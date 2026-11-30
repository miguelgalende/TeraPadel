package com.TeraPadel.AplicacionReservaPadel.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.RequestParam;

import com.TeraPadel.AplicacionReservaPadel.dto.DashboardDto;
import com.TeraPadel.AplicacionReservaPadel.service.AdminService;

// Solo ADMIN (restringido en SecurityConfig).
@RestController
@RequestMapping("/api/admin")
public class AdminController {

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/dashboard")
    public ResponseEntity<DashboardDto> dashboard(@RequestParam(required = false) Integer dias) {
        return ResponseEntity.ok(adminService.obtenerDashboard(dias));
    }
}
