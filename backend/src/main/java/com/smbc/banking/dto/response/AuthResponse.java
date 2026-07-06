package com.smbc.banking.dto.response;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuthResponse {
    private String accessToken;
    private String refreshToken;
    private String tokenType;   // "Bearer"
    private Long expiresIn;     // millis
    private UserResponse user;
}
