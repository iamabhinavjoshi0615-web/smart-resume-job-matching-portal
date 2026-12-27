package com.portal.resume.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.portal.resume.config.ApiException;
import com.portal.resume.config.GeminiProperties;
import com.portal.resume.dto.CandidateMatchResponse;
import com.portal.resume.dto.JobMatchResponse;
import com.portal.resume.entity.Job;
import com.portal.resume.entity.Resume;
import com.portal.resume.repository.JobRepository;
import com.portal.resume.repository.ResumeRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;

@Service
public class MatchingService {

    private static final Logger log = LoggerFactory.getLogger(MatchingService.class);
    private static final String API_KEY_HEADER = "x-goog-api-key";
    private static final int EXPLANATION_TEXT_LIMIT = 4000;

    private final JobRepository jobRepository;
    private final ResumeRepository resumeRepository;
    private final EmbeddingService embeddingService;
    private final RestClient geminiRestClient;
    private final GeminiProperties properties;
    private final ObjectMapper objectMapper;

    public MatchingService(
            JobRepository jobRepository,
            ResumeRepository resumeRepository,
            EmbeddingService embeddingService,
            RestClient geminiRestClient,
            GeminiProperties properties,
            ObjectMapper objectMapper
    ) {
        this.jobRepository = jobRepository;
        this.resumeRepository = resumeRepository;
        this.embeddingService = embeddingService;
        this.geminiRestClient = geminiRestClient;
        this.properties = properties;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public List<CandidateMatchResponse> rankCandidatesForJob(Long jobId, String recruiterEmail) {
        Job job = jobRepository.findByIdWithRecruiter(jobId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found with id: " + jobId));

        if (!job.getRecruiter().getEmail().equalsIgnoreCase(recruiterEmail)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "You can only view ranked candidates for jobs you posted."
            );
        }

        double[] jobVector = embeddingService.fromJson(job.getEmbeddingJson());
        List<Resume> latestResumes = resumeRepository.findLatestResumePerCandidate();

        List<ScoredResume> scored = latestResumes.stream()
                .map(resume -> {
                    double[] resumeVector = embeddingService.fromJson(resume.getEmbeddingJson());
                    double similarity = cosineSimilarity(jobVector, resumeVector);
                    return new ScoredResume(resume, similarity);
                })
                .sorted(Comparator.comparingDouble(ScoredResume::similarity).reversed())
                .toList();

        int topCount = Math.max(0, properties.topExplanations());
        List<CandidateMatchResponse> results = new ArrayList<>(scored.size());

        for (int i = 0; i < scored.size(); i++) {
            ScoredResume item = scored.get(i);
            Resume resume = item.resume();
            double similarity = item.similarity();
            String explanation = (i < topCount)
                    ? generateMatchExplanation(job, resume, similarity)
                    : null;

            results.add(new CandidateMatchResponse(
                    resume.getCandidate().getId(),
                    resume.getCandidate().getName(),
                    resume.getCandidate().getEmail(),
                    resume.getId(),
                    resume.getFileName(),
                    resume.getUploadedAt(),
                    toPercentage(similarity),
                    round(similarity, 4),
                    explanation
            ));
        }

        return results;
    }

    @Transactional(readOnly = true)
    public List<JobMatchResponse> rankJobsForCandidate(String candidateEmail) {
        Resume latestResume = resumeRepository.findLatestByCandidateEmail(candidateEmail)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "No uploaded resume found. Please upload a PDF resume first."
                ));

        double[] resumeVector = embeddingService.fromJson(latestResume.getEmbeddingJson());
        List<Job> jobs = jobRepository.findAllWithRecruiterOrderByCreatedAtDesc();

        List<ScoredJob> scored = jobs.stream()
                .map(job -> {
                    double[] jobVector = embeddingService.fromJson(job.getEmbeddingJson());
                    double similarity = cosineSimilarity(resumeVector, jobVector);
                    return new ScoredJob(job, similarity);
                })
                .sorted(Comparator.comparingDouble(ScoredJob::similarity).reversed())
                .toList();

        int topCount = Math.max(0, properties.topExplanations());
        List<JobMatchResponse> results = new ArrayList<>(scored.size());

        for (int i = 0; i < scored.size(); i++) {
            ScoredJob item = scored.get(i);
            Job job = item.job();
            double similarity = item.similarity();
            String explanation = (i < topCount)
                    ? generateMatchExplanation(job, latestResume, similarity)
                    : null;

            results.add(new JobMatchResponse(
                    job.getId(),
                    job.getTitle(),
                    job.getCompany(),
                    job.getDescription(),
                    job.getRecruiter().getName(),
                    job.getCreatedAt(),
                    toPercentage(similarity),
                    round(similarity, 4),
                    explanation
            ));
        }

        return results;
    }

    public double cosineSimilarity(double[] vectorA, double[] vectorB) {
        if (vectorA == null || vectorB == null || vectorA.length == 0 || vectorA.length != vectorB.length) {
            return 0.0;
        }

        double dotProduct = 0.0;
        double normA = 0.0;
        double normB = 0.0;

        for (int i = 0; i < vectorA.length; i++) {
            dotProduct += vectorA[i] * vectorB[i];
            normA += vectorA[i] * vectorA[i];
            normB += vectorB[i] * vectorB[i];
        }

        if (normA == 0.0 || normB == 0.0) {
            return 0.0;
        }

        // Clamp slight floating-point overshoot (e.g. 1.0000000002) and negative values to [0, 1].
        double similarity = dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
        return Math.max(0.0, Math.min(1.0, similarity));
    }

    private String generateMatchExplanation(Job job, Resume resume, double similarity) {
        if (properties.apiKey() == null || properties.apiKey().isBlank()) {
            log.warn("Skipping Gemini explanation because GEMINI_API_KEY is not configured.");
            return null;
        }

        String prompt = buildExplanationPrompt(job, resume, similarity);
        Map<String, Object> requestBody = Map.of(
                "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt)))),
                "generationConfig", Map.of(
                        "temperature", 0.2,
                        "maxOutputTokens", 256
                )
        );

        try {
            String responseBody = geminiRestClient.post()
                    .uri("/v1beta/models/{model}:generateContent", properties.chatModel())
                    .header(API_KEY_HEADER, properties.apiKey())
                    .body(requestBody)
                    .retrieve()
                    .body(String.class);

            String text = extractGeneratedText(responseBody);
            if (!text.isBlank()) {
                return text;
            }
        } catch (RestClientResponseException ex) {
            log.warn("Gemini explanation API returned status {} for job {} / resume {}: {}",
                    ex.getStatusCode(), job.getId(), resume.getId(), ex.getResponseBodyAsString());
        } catch (RestClientException ex) {
            log.warn("Failed to reach Gemini explanation API for job {} / resume {}",
                    job.getId(), resume.getId(), ex);
        }

        return "AI explanation is temporarily unavailable for this match.";
    }

    private String buildExplanationPrompt(Job job, Resume resume, double similarity) {
        double percentage = toPercentage(similarity);
        return """
                You are an expert technical recruiter assistant.
                Given the job description and candidate resume below (semantic similarity: %.2f%%), \
                write a concise 2-sentence explanation:
                Sentence 1: Highlight why this candidate is a strong or partial match for the role using specific overlapping skills or experience.
                Sentence 2: Identify 1 key missing or weaker skill from the job description.
                Respond with plain text only (no bullet points, no markdown headings, no preamble).

                JOB TITLE: %s
                COMPANY: %s
                JOB DESCRIPTION:
                %s

                CANDIDATE RESUME:
                %s
                """.formatted(
                percentage,
                job.getTitle(),
                job.getCompany(),
                truncate(job.getDescription(), EXPLANATION_TEXT_LIMIT),
                truncate(resume.getExtractedText(), EXPLANATION_TEXT_LIMIT)
        );
    }

    private String extractGeneratedText(String responseBody) {
        if (responseBody == null || responseBody.isBlank()) {
            return "";
        }

        try {
            JsonNode root = objectMapper.readTree(responseBody);
            JsonNode parts = root.path("candidates").path(0).path("content").path("parts");
            if (!parts.isArray()) {
                return "";
            }

            StringBuilder sb = new StringBuilder();
            for (JsonNode part : parts) {
                // Skip reasoning tokens returned by thinking-enabled models.
                if (part.path("thought").asBoolean(false)) {
                    continue;
                }
                String text = part.path("text").asText("");
                if (!text.isBlank()) {
                    if (!sb.isEmpty()) {
                        sb.append(' ');
                    }
                    sb.append(text.trim());
                }
            }
            return sb.toString().replaceAll("\\s+", " ").trim();
        } catch (JsonProcessingException ex) {
            log.warn("Failed to parse Gemini generateContent response", ex);
            return "";
        }
    }

    private double toPercentage(double similarity) {
        return round(similarity * 100.0, 2);
    }

    private double round(double value, int scale) {
        return BigDecimal.valueOf(value)
                .setScale(scale, RoundingMode.HALF_UP)
                .doubleValue();
    }

    private String truncate(String text, int maxChars) {
        if (text == null) {
            return "";
        }
        String trimmed = text.trim();
        return trimmed.length() <= maxChars ? trimmed : trimmed.substring(0, maxChars);
    }

    private record ScoredResume(Resume resume, double similarity) {
    }

    private record ScoredJob(Job job, double similarity) {
    }
}
