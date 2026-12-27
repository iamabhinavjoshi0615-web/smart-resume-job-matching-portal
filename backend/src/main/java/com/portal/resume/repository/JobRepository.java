package com.portal.resume.repository;

import com.portal.resume.entity.Job;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface JobRepository extends JpaRepository<Job, Long> {

    @Query("SELECT j FROM Job j JOIN FETCH j.recruiter ORDER BY j.createdAt DESC")
    List<Job> findAllWithRecruiterOrderByCreatedAtDesc();

    @Query("SELECT j FROM Job j JOIN FETCH j.recruiter WHERE j.id = :id")
    Optional<Job> findByIdWithRecruiter(@Param("id") Long id);
}
