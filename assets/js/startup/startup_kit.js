/**
 * VYOMA ASTRODYNAMICS - Startup Execution & GTM Kit
 * Pricing Calculator, India Grant Navigator (IN-SPACe ₹1 Cr, SISFS, TAF) & Outreach Email Generator
 */

class StartupKit {
  constructor() {
    this.init();
  }

  init() {
    this.bindOutreachGenerator();
  }

  bindOutreachGenerator() {
    const genBtn = document.getElementById('startup-btn-gen-outreach');
    if (genBtn) {
      genBtn.addEventListener('click', () => this.generateOutreachTemplate());
    }

    const copyBtn = document.getElementById('startup-btn-copy-outreach');
    if (copyBtn) {
      copyBtn.addEventListener('click', () => {
        const text = document.getElementById('startup-outreach-text')?.value;
        if (text) {
          navigator.clipboard.writeText(text);
          if (window.App) window.App.showToast('Outreach template copied to clipboard!');
        }
      });
    }
  }

  generateOutreachTemplate() {
    const targetType = document.getElementById('startup-outreach-target')?.value || 'UNIVERSITY';
    const recipientName = document.getElementById('startup-recipient-name')?.value || '[Professor / Team Lead Name]';
    const teamName = document.getElementById('startup-team-name')?.value || '[CubeSat Mission Name]';

    let subject = '';
    let body = '';

    if (targetType === 'UNIVERSITY') {
      subject = `Mission Design & Trajectory Verification for ${teamName}`;
      body = `Dear ${recipientName},

I came across your team's inspiring work on ${teamName}. As an MSc Mathematics researcher specializing in trajectory optimization and spacecraft dynamics, I've developed a lightweight astrodynamics solver (VYOMA ASTRODYNAMICS) designed specifically for university CubeSat teams.

We specialize in calculations that are often tedious to set up in NASA GMAT or too expensive in enterprise STK:
1. Two-body + J2 Delta-V budgeting & launch window analysis.
2. Nonlinear uncertainty propagation (handling tracking and thruster execution error).
3. FCC 5-year post-mission deorbit compliance modeling.

We would love to offer your team free access to our Module A Mission Design tools, or help run a complementary mission analysis for ${teamName} in exchange for your engineering feedback.

Would you have 15 minutes next week for a quick virtual chat?

Warm regards,
Praveen
Founder, VYOMA ASTRODYNAMICS
https://vyoma-astrodynamics.space`;
    } else if (targetType === 'INCUMBENT_LICENSING') {
      subject = `Algorithm Collaboration: Chance-Constrained & Low-Thrust Optimization Core`;
      body = `Dear ${recipientName},

I follow your company's impressive leadership in space situational awareness and mission management.

At VYOMA ASTRODYNAMICS, we build the underlying optimization mathematics for non-standard trajectories that most SSA pipelines approximate:
1. Successive Convexification (SCvx) for multi-revolution electric propulsion transfers.
2. Chance-constrained maneuver planning under full nonlinear state covariance.
3. Cislunar CRTBP / Halo orbit transfer generation for upcoming lunar rideshares.

Rather than competing with your platform, we license our high-performance optimization modules as white-label algorithms or standalone APIs to enhance existing mission planning software.

Could we schedule a brief 15-minute technical introduction with your guidance & navigation lead?

Best regards,
Praveen
Founder, VYOMA ASTRODYNAMICS`;
    }

    const subjectEl = document.getElementById('startup-outreach-subject');
    const bodyEl = document.getElementById('startup-outreach-text');

    if (subjectEl) subjectEl.value = subject;
    if (bodyEl) bodyEl.value = body;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = StartupKit;
}
