package com.portal.resume.repository;

import com.portal.resume.entity.Resume;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ResumeRepository extends JpaRepository<Resume, Long> {

    @Query("SELECT r FROM Resume r JOIN FETCH r.candidate c WHERE LOWER(c.email) = LOWER(:email) ORDER BY r.uploadedAt DESC, r.id DESC LIMIT 1")
    Optional<Resume> findLatestByCandidateEmail(@Param("email") String email);

    @Query("""
            SELECT r FROM Resume r
            JOIN FETCH r.candidate
            WHERE r.id IN (
                SELECT MAX(r2.id) FROM Resume r2 GROUP BY r2.candidate.id
            )
            """)
    List<Resume> findLatestResumePerCandidate();
}
