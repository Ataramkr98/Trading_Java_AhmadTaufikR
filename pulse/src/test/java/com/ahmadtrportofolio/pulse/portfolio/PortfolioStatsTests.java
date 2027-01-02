package com.ahmadtrportofolio.pulse.portfolio;

import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class PortfolioStatsTests {
    @Test
    void drawdownUsesTheLargestPercentageDeclineFromAPrecedingPeak() {
        var curve = List.of(100, 80, 200, 170, 210).stream().map(BigDecimal::valueOf).toList();
        assertThat(PortfolioService.maxDrawdown(curve)).isEqualByComparingTo("20.00");
    }

    @Test
    void noPositivePeakProducesNoDrawdown() {
        assertThat(PortfolioService.maxDrawdown(List.of(BigDecimal.ZERO))).isZero();
        assertThat(PortfolioService.maxDrawdown(List.of())).isZero();
    }
}
