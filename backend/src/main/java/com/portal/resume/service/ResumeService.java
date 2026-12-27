package com.portal.resume.service;

import com.portal.resume.config.ApiException;
import com.portal.resume.dto.ResumeUploadResponse;
import com.portal.resume.entity.Resume;
import com.portal.resume.entity.User;
import com.portal.resume.repository.ResumeRepository;
import com.portal.resume.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class ResumeService {

    private static final int PREVIEW_MAX_LENGTH = 300;

    private final ResumeRepository resumeRepository;
    private final UserRepository userRepository;
    private final ResumeParserService resumeParserService;
    private final EmbeddingService embeddingService;

    public ResumeService(
            ResumeRepository resumeRepository,
            UserRepository userRepository,
            ResumeParserService resumeParserService,
            EmbeddingService embeddingService
    ) {
        this.resumeRepository = resumeRepository;
        this.userRepository = userRepository;
        this.resumeParserService = resumeParserService;
        this.embeddingService = embeddingService;
    }

    @Transactional
    public ResumeUploadResponse uploadResume(MultipartFile file, String candidateEmail) {
        User candidate = userRepository.findByEmailIgnoreCase(candidateEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Candidate account not found."));

        String extractedText = resumeParserService.extractText(file);
        String embeddingJson = embeddingService.generateEmbeddingJson(extractedText);

        String fileName = sanitizeFileName(file.getOriginalFilename());
        Resume resume = new Resume(candidate, fileName, extractedText, embeddingJson);
        Resume saved = resumeRepository.save(resume);

        String preview = extractedText.length() > PREVIEW_MAX_LENGTH
                ? extractedText.substring(0, PREVIEW_MAX_LENGTH) + "..."
                : extractedText;

        return new ResumeUploadResponse(
                saved.getId(),
                saved.getFileName(),
                extractedText.length(),
                preview,
                saved.getUploadedAt()
        );
    }

    private String sanitizeFileName(String originalFilename) {
        if (originalFilename == null || originalFilename.isBlank()) {
            return "resume.pdf";
        }
        String baseName = originalFilename.replace('\\', '/');
        int lastSlash = baseName.lastIndexOf('/');
        if (lastSlash >= 0) {
            baseName = baseName.substring(lastSlash + 1);
        }
        return baseName.isBlank() ? "resume.pdf" : baseName;
    }
}
