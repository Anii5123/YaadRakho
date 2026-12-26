package com.yaadrakho.capture;

import com.yaadrakho.auth.CurrentUser;
import com.yaadrakho.capture.CaptureService.CaptureConfirmRequest;
import com.yaadrakho.capture.CaptureService.CaptureConfirmResult;
import com.yaadrakho.capture.CaptureService.CaptureProposal;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/capture")
public class CaptureController {

    private final CaptureService captureService;

    public CaptureController(CaptureService captureService) {
        this.captureService = captureService;
    }

    @PostMapping
    public CaptureProposal propose(@RequestBody CaptureRequest req, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        return captureService.propose(ownerId, req.text());
    }

    @PostMapping("/confirm")
    @ResponseStatus(HttpStatus.CREATED)
    public CaptureConfirmResult confirm(@RequestBody CaptureConfirmRequest req, Authentication auth) {
        UUID ownerId = CurrentUser.requireId(auth);
        return captureService.confirm(ownerId, req);
    }

    public record CaptureRequest(String text) {}
}
