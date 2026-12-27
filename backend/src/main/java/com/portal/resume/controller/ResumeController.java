package com.portal.resume.controller;

import com.portal.resume.dto.JobMatchResponse;
import com.portal.resume.dto.ResumeUploadResponse;
import com.portal.resume.service.MatchingService;
import com.portal.resume.service.ResumeService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/resumes")
public class ResumeController {

    private final ResumeService resumeService;
    private final MatchingService matchingService;

    public ResumeController(ResumeService resumeService, MatchingService matchingService) {
        this.resumeService = resumeService;
        this.matchingService = matchingService;
    }

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @PreAuthorize("hasRole('CANDIDATE')")
    public ResponseEntity<ResumeUploadResponse> uploadResume(
            @RequestParam("file") MultipartFile file,
            Authentication authentication
    ) {
        ResumeUploadResponse response = resumeService.uploadResume(file, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/matches")
    @PreAuthorize("hasRole('CANDIDATE')")
    public ResponseEntity<List<JobMatchResponse>> getMatches(Authentication authentication) {
        return ResponseEntity.ok(matchingService.rankJobsForCandidate(authentication.getName()));
    }
}
