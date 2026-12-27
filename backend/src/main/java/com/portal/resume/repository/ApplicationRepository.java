package com.portal.resume.repository;

import com.portal.resume.entity.Application;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ApplicationRepository extends JpaRepository<Application, Long> {

    boolean existsByJobIdAndCandidateId(Long jobId, Long candidateId);

    @Query("""
            SELECT a FROM Application a
            JOIN FETCH a.job j
            JOIN FETCH j.recruiter
            JOIN FETCH a.candidate
            JOIN FETCH a.resume
            WHERE a.id = :id
            """)
    Optional<Application> findByIdWithDetails(@Param("id") Long id);

    @Query("""
            SELECT a FROM Application a
            JOIN FETCH a.job j
            JOIN FETCH j.recruiter
            JOIN FETCH a.candidate c
            JOIN FETCH a.resume
            WHERE LOWER(c.email) = LOWER(:email)
            ORDER BY a.appliedAt DESC
            """)
    List<Application> findByCandidateEmailWithDetails(@Param("email") String email);

    @Query("""
            SELECT a FROM Application a
            JOIN FETCH a.job j
            JOIN FETCH j.recruiter
            JOIN FETCH a.candidate
            JOIN FETCH a.resume
            WHERE j.id = :jobId
            ORDER BY a.appliedAt DESC
            """)
    List<Application> findByJobIdWithDetails(@Param("jobId") Long jobId);
}
