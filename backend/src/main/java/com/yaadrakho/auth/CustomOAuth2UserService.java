package com.yaadrakho.auth;

import java.util.UUID;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CustomOAuth2UserService extends DefaultOAuth2UserService {

    private final UserRepository userRepository;

    public CustomOAuth2UserService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    @Transactional
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oauthUser = super.loadUser(userRequest);
        String sub = oauthUser.getAttribute("sub");
        String email = oauthUser.getAttribute("email");
        String name = oauthUser.getAttribute("name");

        if (sub == null || email == null) {
            throw new OAuth2AuthenticationException("Missing required Google profile attributes");
        }

        String displayName = (name != null && !name.isBlank()) ? name : email;

        userRepository.findByGoogleSub(sub)
                .ifPresentOrElse(
                        existing -> existing.updateProfile(email, displayName),
                        () -> userRepository.save(new UserEntity(UUID.randomUUID(), sub, email, displayName))
                );

        return oauthUser;
    }
}
