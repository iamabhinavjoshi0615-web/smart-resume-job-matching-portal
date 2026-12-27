package com.portal.resume.service;

import com.portal.resume.config.ApiException;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.encryption.InvalidPasswordException;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.util.Arrays;
import java.util.Locale;

@Service
public class ResumeParserService {

    private static final byte[] PDF_MAGIC_BYTES = {'%', 'P', 'D', 'F', '-'};
    private static final String PDF_CONTENT_TYPE = "application/pdf";

    public String extractText(MultipartFile file) {
        validatePdfFile(file);

        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Could not read uploaded PDF file.", ex);
        }

        if (!hasPdfMagicHeader(bytes)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Invalid file content. Only genuine PDF files are allowed.");
        }

        try (PDDocument document = Loader.loadPDF(bytes)) {
            if (document.isEncrypted()) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "Password-protected PDFs are not supported. Please upload an unlocked PDF."
                );
            }

            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            String rawText = stripper.getText(document);
            String cleaned = normalizeWhitespace(rawText);

            if (cleaned.isEmpty()) {
                throw new ApiException(
                        HttpStatus.BAD_REQUEST,
                        "No readable text was found in the PDF. Please upload a text-based PDF resume."
                );
            }

            return cleaned;
        } catch (InvalidPasswordException ex) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Password-protected PDFs are not supported. Please upload an unlocked PDF.",
                    ex
            );
        } catch (IOException ex) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Failed to parse the PDF file. Please ensure the file is a valid, uncorrupted PDF.",
                    ex
            );
        }
    }

    private void validatePdfFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Please upload a non-empty PDF file.");
        }

        String originalName = file.getOriginalFilename();
        if (originalName == null || !originalName.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Only PDF files (.pdf) are allowed.");
        }

        String contentType = file.getContentType();
        if (contentType != null
                && !contentType.isBlank()
                && !PDF_CONTENT_TYPE.equalsIgnoreCase(contentType)
                && !"application/x-pdf".equalsIgnoreCase(contentType)
                && !"application/octet-stream".equalsIgnoreCase(contentType)) {
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Unsupported file type '" + contentType + "'. Only application/pdf is allowed."
            );
        }
    }

    // Verify %PDF- magic bytes so renamed non-PDF files are rejected before PDFBox parses them.
    private boolean hasPdfMagicHeader(byte[] bytes) {
        if (bytes.length < PDF_MAGIC_BYTES.length) {
            return false;
        }
        return Arrays.equals(Arrays.copyOfRange(bytes, 0, PDF_MAGIC_BYTES.length), PDF_MAGIC_BYTES);
    }

    private String normalizeWhitespace(String text) {
        if (text == null) {
            return "";
        }
        return text
                .replace("\u0000", "")
                .replaceAll("\\r\\n?", "\n")
                .replaceAll("[ \\t\\f\\u000B]+", " ")
                .replaceAll("\\n{3,}", "\n\n")
                .trim();
    }
}
