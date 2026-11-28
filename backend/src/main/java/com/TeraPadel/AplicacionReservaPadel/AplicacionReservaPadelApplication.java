package com.TeraPadel.AplicacionReservaPadel;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.data.mongodb.repository.config.EnableMongoRepositories;
import org.springframework.data.web.config.EnableSpringDataWebSupport;
import org.springframework.data.web.config.EnableSpringDataWebSupport.PageSerializationMode;

@SpringBootApplication
@EnableMongoRepositories(basePackages = "com.TeraPadel.AplicacionReservaPadel.repository")
@EnableSpringDataWebSupport(pageSerializationMode = PageSerializationMode.VIA_DTO)
public class AplicacionReservaPadelApplication {

	public static void main(String[] args) {
		SpringApplication.run(AplicacionReservaPadelApplication.class, args);
	}

}
