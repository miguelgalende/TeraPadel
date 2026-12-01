package com.TeraPadel.AplicacionReservaPadel.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.concurrent.ThreadPoolTaskExecutor;

@Configuration
public class CorreoCuentaConfig {
    @Bean(defaultCandidate = false)
    ThreadPoolTaskExecutor correoCuentaExecutor() {
        var executor = new ThreadPoolTaskExecutor();
        executor.setCorePoolSize(2);
        executor.setMaxPoolSize(2);
        executor.setQueueCapacity(64);
        executor.setThreadNamePrefix("correo-cuenta-");
        return executor;
    }
}
