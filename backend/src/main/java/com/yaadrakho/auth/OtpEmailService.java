package com.yaadrakho.auth;

import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

@Service
public class OtpEmailService {

    private static final Logger log = LoggerFactory.getLogger(OtpEmailService.class);

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final RestClient restClient;
    private final String fromEmail;
    private final String resendApiKey;
    private final String smtpHost;

    public OtpEmailService(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${app.email.from}") String fromEmail,
            @Value("${app.email.resend-api-key:}") String resendApiKey,
            @Value("${app.email.smtp-host:}") String smtpHost) {
        this.mailSenderProvider = mailSenderProvider;
        this.restClient = RestClient.create();
        this.fromEmail = fromEmail;
        this.resendApiKey = resendApiKey;
        this.smtpHost = smtpHost;
    }

    public void sendOtp(String toEmail, String code) {
        String subject = "Your YaadRakho login code: " + code;
        String body = "Your YaadRakho verification code is: " + code
                + "\n\nThis code expires in 10 minutes. If you didn't request it, you can ignore this email.";
        sendEmail(toEmail, subject, body, null);
    }

    public void sendEmail(String toEmail, String subject, String body, String idempotencyKey) {
        if (isValidResendKey(resendApiKey)) {
            sendViaResend(toEmail, subject, body, idempotencyKey);
            return;
        }

        JavaMailSender mailSender = mailSenderProvider.getIfAvailable();
        if (mailSender != null && smtpHost != null && !smtpHost.isBlank()) {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(fromEmail);
            message.setTo(toEmail);
            message.setSubject(subject);
            message.setText(body);
            mailSender.send(message);
            return;
        }

        log.warn("No email provider configured (RESEND_API_KEY or SMTP_HOST). Email to {} was not sent.", toEmail);
        throw new IllegalStateException("Email service is not configured on the server");
    }

    private void sendViaResend(String toEmail, String subject, String text, String idempotencyKey) {
        var req = restClient.post()
                .uri("https://api.resend.com/emails")
                .header("Authorization", "Bearer " + resendApiKey)
                .contentType(MediaType.APPLICATION_JSON);

        if (idempotencyKey != null && !idempotencyKey.isBlank()) {
            req = req.header("Idempotency-Key", idempotencyKey);
        }

        req.body(Map.of(
                        "from", fromEmail,
                        "to", List.of(toEmail),
                        "subject", subject,
                        "text", text
                ))
                .retrieve()
                .toBodilessEntity();
    }

    private static boolean isValidResendKey(String key) {
        return key != null && !key.isBlank() && !key.startsWith("re_xxx");
    }
}
