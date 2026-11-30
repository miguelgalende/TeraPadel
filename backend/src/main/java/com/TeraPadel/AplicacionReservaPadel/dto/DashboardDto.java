package com.TeraPadel.AplicacionReservaPadel.dto;

import lombok.Data;
import java.util.List;

@Data
public class DashboardDto {

    private long usuarios;

    private long clubes;

    private long pistas;

    private long reservas;

    private long reservasConfirmadas;

    private long reservasCanceladas;

    private List<Demanda> demandaPorPista = List.of();
    private List<Demanda> demandaPorHora = List.of();

    public record Demanda(String nombre, long reservas) {}

}
