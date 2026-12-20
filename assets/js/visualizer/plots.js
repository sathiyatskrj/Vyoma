/**
 * VYOMA ASTRODYNAMICS - Integrated Chart & Canvas Plotting Helpers
 * Robust Chart.js lifecycle management & 2D Porkchop Heatmaps
 */

class PlotHelpers {
  /**
   * Render Altitude Decay vs. Time Line Chart (Chart.js)
   */
  static renderDecayChart(canvasId, decayHistory, targetYears = 5.0) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const labels = decayHistory.map(d => (d.day / 365.25).toFixed(1));
    const dataPoints = decayHistory.map(d => d.altKm);

    if (window._decayChartInstance) {
      window._decayChartInstance.destroy();
      window._decayChartInstance = null;
    }

    try {
      window._decayChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
          labels: labels,
          datasets: [
            {
              label: 'Orbital Altitude (km)',
              data: dataPoints,
              borderColor: '#00f0ff',
              backgroundColor: 'rgba(0, 240, 255, 0.1)',
              fill: true,
              tension: 0.15,
              borderWidth: 2,
              pointRadius: 0
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 400 },
          plugins: {
            legend: { labels: { color: '#cbd5e1', font: { family: 'Outfit' } } },
            tooltip: {
              callbacks: {
                title: (ctx) => `Time: ${ctx[0].label} Years`,
                label: (ctx) => `Altitude: ${ctx.parsed.y.toFixed(1)} km`
              }
            }
          },
          scales: {
            x: {
              title: { display: true, text: 'Time in Orbit (Years)', color: '#94a3b8' },
              grid: { color: 'rgba(255, 255, 255, 0.05)' },
              ticks: { color: '#94a3b8', maxTicksLimit: 10 }
            },
            y: {
              title: { display: true, text: 'Altitude (km)', color: '#94a3b8' },
              grid: { color: 'rgba(255, 255, 255, 0.05)' },
              ticks: { color: '#94a3b8' },
              min: 0
            }
          }
        }
      });
    } catch (e) {
      console.warn('Decay chart render warning:', e);
    }

    return window._decayChartInstance;
  }

  /**
   * Render Delta-V Budget Breakdown Bar Chart
   */
  static renderDeltaVChart(canvasId, dvBreakdown) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (window._dvChartInstance) {
      window._dvChartInstance.destroy();
      window._dvChartInstance = null;
    }

    const labels = Object.keys(dvBreakdown);
    const values = Object.values(dvBreakdown);

    try {
      window._dvChartInstance = new Chart(ctx, {
        type: 'bar',
        data: {
          labels: labels,
          datasets: [{
            label: 'Delta-V (km/s)',
            data: values,
            backgroundColor: ['#00f0ff', '#ffb703', '#9d4edd', '#10b981'],
            borderRadius: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 300 },
          plugins: {
            legend: { display: false }
          },
          scales: {
            x: { grid: { color: 'rgba(255, 255, 255, 0.05)' }, ticks: { color: '#cbd5e1', font: { size: 11 } } },
            y: {
              title: { display: true, text: 'Delta-V (km/s)', color: '#94a3b8' },
              grid: { color: 'rgba(255, 255, 255, 0.05)' },
              ticks: { color: '#94a3b8' }
            }
          }
        }
      });
    } catch (e) {
      console.warn('Delta-V chart render warning:', e);
    }

    return window._dvChartInstance;
  }

  /**
   * Render SCvx Convergence Chart (Cost & Constraint Violation vs Iteration)
   */
  static renderSCvxConvergence(canvasId, history) {
    return PlotHelpers.renderSCvxChart(canvasId, history);
  }

  static renderSCvxChart(canvasId, history) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    if (window._scvxChartInstance) {
      window._scvxChartInstance.destroy();
      window._scvxChartInstance = null;
    }

    const labels = history.map(h => `Iter ${h.iteration}`);
    const costData = history.map(h => parseFloat(h.costDeltaV));
    const violData = history.map(h => Math.max(1e-7, parseFloat(h.constraintViolation)));

    try {
      window._scvxChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
          labels: labels,
          datasets: [
            {
              label: 'Cost ΔV (km/s)',
              data: costData,
              borderColor: '#ffb703',
              backgroundColor: 'rgba(255, 183, 3, 0.1)',
              yAxisID: 'yCost',
              borderWidth: 2.5,
              tension: 0.2,
              fill: true
            },
            {
              label: 'Constraint Violation',
              data: violData,
              borderColor: '#f43f5e',
              borderDash: [5, 5],
              yAxisID: 'yViol',
              borderWidth: 2,
              tension: 0.2
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 400 },
          plugins: { legend: { labels: { color: '#cbd5e1' } } },
          scales: {
            x: { grid: { color: 'rgba(255, 255, 255, 0.05)' }, ticks: { color: '#94a3b8' } },
            yCost: {
              type: 'linear',
              position: 'left',
              title: { display: true, text: 'Delta-V (km/s)', color: '#ffb703' },
              grid: { color: 'rgba(255, 255, 255, 0.05)' },
              ticks: { color: '#ffb703' }
            },
            yViol: {
              type: 'logarithmic',
              position: 'right',
              title: { display: true, text: 'Violation (Log)', color: '#f43f5e' },
              grid: { drawOnChartArea: false },
              ticks: { color: '#f43f5e' }
            }
          }
        }
      });
    } catch (e) {
      console.warn('SCvx chart render warning:', e);
    }

    return window._scvxChartInstance;
  }

  /**
   * Draw 2D Canvas Porkchop Contour / Heatmap
   */
  static drawPorkchopCanvas(canvasId, gridData) {
    PlotHelpers.renderPorkchopContour(canvasId, gridData);
  }

  static renderPorkchopContour(canvasId, gridData) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !gridData) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const width = canvas.width || 700;
    const height = canvas.height || 200;

    ctx.clearRect(0, 0, width, height);

    const { grid, numDepSteps, numTofSteps } = gridData;
    if (!grid || !numDepSteps || !numTofSteps) return;

    const cellW = width / numDepSteps;
    const cellH = height / numTofSteps;

    let minDV = 99, maxDV = 0;
    for (let i = 0; i < numDepSteps; i++) {
      for (let j = 0; j < numTofSteps; j++) {
        if (grid[i] && grid[i][j]) {
          const dv = grid[i][j].dvTotal;
          if (dv < minDV) minDV = dv;
          if (dv < 20 && dv > maxDV) maxDV = dv;
        }
      }
    }

    for (let i = 0; i < numDepSteps; i++) {
      for (let j = 0; j < numTofSteps; j++) {
        if (grid[i] && grid[i][j]) {
          const dv = grid[i][j].dvTotal;
          const norm = Math.max(0, Math.min(1, (dv - minDV) / (maxDV - minDV + 0.01)));
          const hue = (1.0 - norm) * 240;
          ctx.fillStyle = `hsl(${hue}, 90%, ${40 + norm * 20}%)`;
          ctx.fillRect(i * cellW, (numTofSteps - 1 - j) * cellH, cellW + 1, cellH + 1);
        }
      }
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = '11px JetBrains Mono, monospace';
    ctx.fillText(`Optimal ΔV: ${minDV.toFixed(2)} km/s`, 12, 22);
    ctx.fillText(`Max Window ΔV: ${maxDV.toFixed(2)} km/s`, 12, 38);
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = PlotHelpers;
}
