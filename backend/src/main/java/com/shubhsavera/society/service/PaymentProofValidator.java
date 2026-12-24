package com.shubhsavera.society.service;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Iterator;

import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@Service
public class PaymentProofValidator {
    private static final long MAX_PROOF_SIZE = 5 * 1024 * 1024;

    public ValidatedProof validate(MultipartFile proof) {
        if (proof == null || proof.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Attach a payment screenshot before recording payment.");
        }
        if (proof.getSize() > MAX_PROOF_SIZE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment screenshot must be 5 MB or smaller.");
        }
        String contentType = proof.getContentType();
        if (!"image/jpeg".equals(contentType) && !"image/png".equals(contentType) && !"application/pdf".equals(contentType)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment proof must be a JPG, PNG, or PDF file.");
        }
        try {
            byte[] bytes = proof.getBytes();
            if ("application/pdf".equals(contentType)) {
                try (PDDocument pdf = Loader.loadPDF(bytes)) {
                    if (pdf.isEncrypted() || pdf.getNumberOfPages() < 1 || pdf.getNumberOfPages() > 10) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment proof PDF must contain between 1 and 10 pages and must not be encrypted.");
                    }
                }
                return new ValidatedProof(bytes, contentType);
            }
            try (ImageInputStream input = ImageIO.createImageInputStream(new ByteArrayInputStream(bytes))) {
                Iterator<ImageReader> readers = ImageIO.getImageReaders(input);
                if (!readers.hasNext()) {
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The attached file is not a valid image.");
                }
                ImageReader reader = readers.next();
                try {
                    reader.setInput(input, true, true);
                    int width = reader.getWidth(0);
                    int height = reader.getHeight(0);
                    if (width <= 0 || height <= 0 || width > 10000 || height > 10000 || (long) width * height > 40000000L) {
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Payment screenshot dimensions are too large.");
                    }
                } finally {
                    reader.dispose();
                }
            }
            if (ImageIO.read(new ByteArrayInputStream(bytes)) == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The attached file is not a valid image.");
            }
            return new ValidatedProof(bytes, contentType);
        } catch (IOException exception) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not read the payment screenshot.");
        }
    }

    public record ValidatedProof(byte[] bytes, String contentType) {
    }
}
