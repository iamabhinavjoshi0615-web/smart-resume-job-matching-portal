package com.portal.resume.service;

import com.portal.resume.config.ApiException;
import com.portal.resume.dto.CreateJobRequest;
import com.portal.resume.dto.JobResponse;
import com.portal.resume.entity.Job;
import com.portal.resume.entity.User;
import com.portal.resume.repository.JobRepository;
import com.portal.resume.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class JobService {

    private final JobRepository jobRepository;
    private final UserRepository userRepository;
    private final EmbeddingService embeddingService;

    public JobService(
            JobRepository jobRepository,
            UserRepository userRepository,
            EmbeddingService embeddingService
    ) {
        this.jobRepository = jobRepository;
        this.userRepository = userRepository;
        this.embeddingService = embeddingService;
    }

    @Transactional
    public JobResponse createJob(CreateJobRequest request, String recruiterEmail) {
        User recruiter = userRepository.findByEmailIgnoreCase(recruiterEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Recruiter account not found."));

        String title = request.title().trim();
        String company = request.company().trim();
        String description = request.description().trim();

        String textToEmbed = "Job Title: " + title + "\nCompany: " + company + "\nDescription:\n" + description;
        String embeddingJson = embeddingService.generateEmbeddingJson(textToEmbed);

        Job job = new Job(title, company, description, recruiter, embeddingJson);
        Job saved = jobRepository.save(job);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<JobResponse> getAllJobs() {
        return jobRepository.findAllWithRecruiterOrderByCreatedAtDesc()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public JobResponse getJobById(Long id) {
        Job job = jobRepository.findByIdWithRecruiter(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found with id: " + id));
        return toResponse(job);
    }

    private JobResponse toResponse(Job job) {
        return new JobResponse(
                job.getId(),
                job.getTitle(),
                job.getCompany(),
                job.getDescription(),
                job.getRecruiter().getName(),
                job.getRecruiter().getEmail(),
                job.getCreatedAt()
        );
    }
}
