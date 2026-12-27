package com.portal.resume.service;

import com.portal.resume.config.ApiException;
import com.portal.resume.dto.ApplicationResponse;
import com.portal.resume.entity.Application;
import com.portal.resume.entity.ApplicationStatus;
import com.portal.resume.entity.Job;
import com.portal.resume.entity.Resume;
import com.portal.resume.entity.User;
import com.portal.resume.repository.ApplicationRepository;
import com.portal.resume.repository.JobRepository;
import com.portal.resume.repository.ResumeRepository;
import com.portal.resume.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
public class ApplicationService {

    private final ApplicationRepository applicationRepository;
    private final JobRepository jobRepository;
    private final UserRepository userRepository;
    private final ResumeRepository resumeRepository;

    public ApplicationService(
            ApplicationRepository applicationRepository,
            JobRepository jobRepository,
            UserRepository userRepository,
            ResumeRepository resumeRepository
    ) {
        this.applicationRepository = applicationRepository;
        this.jobRepository = jobRepository;
        this.userRepository = userRepository;
        this.resumeRepository = resumeRepository;
    }

    @Transactional
    public ApplicationResponse applyToJob(Long jobId, String candidateEmail) {
        User candidate = userRepository.findByEmailIgnoreCase(candidateEmail)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Candidate account not found."));

        Job job = jobRepository.findByIdWithRecruiter(jobId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found with id: " + jobId));

        if (applicationRepository.existsByJobIdAndCandidateId(job.getId(), candidate.getId())) {
            throw new ApiException(HttpStatus.CONFLICT, "You have already applied to this job.");
        }

        Resume latestResume = resumeRepository.findLatestByCandidateEmail(candidateEmail)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Please upload a PDF resume before applying to a job."
                ));

        Application application = new Application(job, candidate, latestResume, ApplicationStatus.APPLIED);
        Application saved = applicationRepository.save(application);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> getMyApplications(String candidateEmail) {
        return applicationRepository.findByCandidateEmailWithDetails(candidateEmail)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> getJobApplications(Long jobId, String recruiterEmail) {
        Job job = jobRepository.findByIdWithRecruiter(jobId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Job not found with id: " + jobId));

        if (!job.getRecruiter().getEmail().equalsIgnoreCase(recruiterEmail)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "You can only view applications for jobs you posted."
            );
        }

        return applicationRepository.findByJobIdWithDetails(jobId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public ApplicationResponse updateApplicationStatus(
            Long applicationId,
            ApplicationStatus newStatus,
            String recruiterEmail
    ) {
        if (newStatus != ApplicationStatus.SHORTLISTED && newStatus != ApplicationStatus.REJECTED) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Application status can only be updated to SHORTLISTED or REJECTED."
            );
        }

        Application application = applicationRepository.findByIdWithDetails(applicationId)
                .orElseThrow(() -> new ApiException(
                        HttpStatus.NOT_FOUND,
                        "Application not found with id: " + applicationId
                ));

        if (!application.getJob().getRecruiter().getEmail().equalsIgnoreCase(recruiterEmail)) {
            throw new ApiException(
                    HttpStatus.FORBIDDEN,
                    "You can only update applications for jobs you posted."
            );
        }

        application.setStatus(newStatus);
        Application saved = applicationRepository.save(application);
        return toResponse(saved);
    }

    private ApplicationResponse toResponse(Application application) {
        return new ApplicationResponse(
                application.getId(),
                application.getJob().getId(),
                application.getJob().getTitle(),
                application.getJob().getCompany(),
                application.getCandidate().getId(),
                application.getCandidate().getName(),
                application.getCandidate().getEmail(),
                application.getResume().getId(),
                application.getResume().getFileName(),
                application.getStatus(),
                application.getAppliedAt()
        );
    }
}
