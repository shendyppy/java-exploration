package com.smbc.banking.config;

import com.smbc.banking.service.notification.RedisNotificationBus;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.listener.ChannelTopic;
import org.springframework.data.redis.listener.RedisMessageListenerContainer;
import org.springframework.context.annotation.Bean;

import java.nio.charset.StandardCharsets;

/**
 * Hanya aktif di profile {@code !local}: subscribe channel notifikasi Redis dan
 * teruskan pesan ke RedisNotificationBus.onMessage → dispatch ke emitter lokal.
 */
@Configuration
@Profile("!local")
@RequiredArgsConstructor
public class NotificationRedisConfig {

    private final RedisConnectionFactory connectionFactory;
    private final RedisNotificationBus bus;

    @Bean(destroyMethod = "destroy")
    RedisMessageListenerContainer notificationListenerContainer() {
        RedisMessageListenerContainer container = new RedisMessageListenerContainer();
        container.setConnectionFactory(connectionFactory);
        MessageListener listener = new MessageListener() {
            @Override
            public void onMessage(Message message, byte[] pattern) {
                String body = new String(message.getBody(), StandardCharsets.UTF_8);
                bus.onMessage(body);
            }
        };
        container.addMessageListener(listener, new ChannelTopic(RedisNotificationBus.CHANNEL));
        return container;
    }
}
