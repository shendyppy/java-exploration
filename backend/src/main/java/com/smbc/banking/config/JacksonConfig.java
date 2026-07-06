package com.smbc.banking.config;

import com.fasterxml.jackson.core.JsonGenerator;
import com.fasterxml.jackson.databind.JsonSerializer;
import com.fasterxml.jackson.databind.SerializerProvider;
import org.springframework.boot.autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.io.IOException;
import java.math.BigDecimal;

/**
 * Serialize semua BigDecimal (uang) sebagai STRING di JSON, bukan angka.
 *
 * Kenapa: JSON number = IEEE-754 double di sisi klien (JS). Nominal uang yang
 * besar/berdesimal bisa kehilangan presisi begitu di-parse jadi Number. Dengan
 * mengirim string ("5000000.0000"), frontend memproses angkanya lewat BigInt
 * (lihat money.ts) tanpa pernah menyentuh float. Standar di sistem finansial.
 *
 * toPlainString() dipakai agar tidak muncul notasi ilmiah (mis. 1E+7).
 */
@Configuration
public class JacksonConfig {

    @Bean
    Jackson2ObjectMapperBuilderCustomizer bigDecimalAsString() {
        return builder -> builder.serializerByType(BigDecimal.class, new JsonSerializer<BigDecimal>() {
            @Override
            public void serialize(BigDecimal value, JsonGenerator gen, SerializerProvider serializers) throws IOException {
                gen.writeString(value.toPlainString());
            }
        });
    }
}
