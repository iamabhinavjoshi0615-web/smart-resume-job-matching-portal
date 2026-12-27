package com.portal.resume.controller;

import com.portal.resume.dto.ApplicationResponse;
import com.portal.resume.dto.CandidateMatchResponse;
import com.portal.resume.dto.CreateJobRequest;
import com.portal.resume.dto.JobResponse;
import com.portal.resume.service.ApplicationService;
import com.portal.resume.service.JobService;
import com.portal.resume.service.MatchingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/jobs")
public class JobController {

    private final JobService jobService;
    private final MatchingService matchingService;
    private final ApplicationService applicationService;

    public JobController(
            JobService jobService,
            MatchingService matchingService,
            ApplicationService applicationService
    ) {
        this.jobService = jobService;
        this.matchingService = matchingService;
        this.applicationService = applicationService;
    }

    @PostMapping
    @PreAuthorize("hasRole('RECRUITER')")
    public ResponseEntity<JobResponse> createJob(
            @Valid @RequestBody CreateJobRequest request,
            Authentication authentication
    ) {
        JobResponse created = jobService.createJob(request, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @GetMapping
    public ResponseEntity<List<JobResponse>> listJobs() {
        return ResponseEntity.ok(jobService.getAllJobs());
    }

    @GetMapping("/{id}")
    public ResponseEntity<JobResponse> getJob(@PathVariable Long id) {
        return ResponseEntity.ok(jobService.getJobById(id));
    }

    @GetMapping("/{id}/candidates")
    @PreAuthorize("hasRole('RECRUITER')")
    public ResponseEntity<List<CandidateMatchResponse>> rankCandidates(
            @PathVariable Long id,
            Authentication authentication
    ) {
        return ResponseEntity.ok(matchingService.rankCandidatesForJob(id, authentication.getName()));
    }

    @GetMapping("/{jobId}/applications")
    @PreAuthorize("hasRole('RECRUITER')")
    public ResponseEntity<List<ApplicationResponse>> getJobApplications(
            @PathVariable Long jobId,
            Authentication authentication
    ) {
        return ResponseEntity.ok(applicationService.getJobApplications(jobId, authentication.getName()));
    }
}
