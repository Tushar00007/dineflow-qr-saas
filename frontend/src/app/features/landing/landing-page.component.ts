import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import {
  LucideAngularModule,
  QrCode,
  ChefHat,
  BarChart3,
  ShieldCheck,
  BellRing,
  Globe,
  ArrowRight,
  Sparkles,
  Store
} from 'lucide-angular';

@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [CommonModule, RouterLink, LucideAngularModule],
  template: `
    <div class="landing">
      <header class="nav">
        <div class="brand">
          <div class="brand-badge"><lucide-icon [img]="QrCode" [size]="20"></lucide-icon></div>
          <span>DineFlow <strong>SaaS</strong></span>
        </div>
        <div class="nav-actions">
          <a routerLink="/menu/saffron-sage/saffron-t01-token" class="df-btn df-btn-secondary">Live QR Menu Demo</a>
          <a routerLink="/login" class="df-btn df-btn-primary">Sign In <lucide-icon [img]="ArrowRight" [size]="16"></lucide-icon></a>
        </div>
      </header>

      <section class="hero">
        <div class="hero-copy">
          <div class="pill"><lucide-icon [img]="Sparkles" [size]="14"></lucide-icon> Multi-Tenant QR Dining Operating System</div>
          <h1>Elevate every table with instant QR ordering & real-time kitchen sync.</h1>
          <p>
            One commercial SaaS platform built for independent restaurants and hospitality groups.
            Multilingual mobile menus (EN / मराठी / हिंदी), live Socket.IO kitchen displays, table service bells, and MySQL-backed analytics.
          </p>
          <div class="hero-cta">
            <a routerLink="/menu/saffron-sage/saffron-t01-token" class="df-btn df-btn-green">
              <lucide-icon [img]="QrCode" [size]="18"></lucide-icon>
              Open Saffron & Sage Table T-01
            </a>
            <a routerLink="/menu/velvet-olive/velvet-t01-token" class="df-btn df-btn-secondary">
              <lucide-icon [img]="Store" [size]="18"></lucide-icon>
              Open Velvet Olive Table T-01
            </a>
            <a routerLink="/login" class="df-btn df-btn-primary">
              Open Admin / KDS / Super Admin
            </a>
          </div>
        </div>

        <div class="hero-cards">
          <div class="portal-card">
            <div class="icon-box indigo"><lucide-icon [img]="BarChart3" [size]="22"></lucide-icon></div>
            <h3>Restaurant Admin</h3>
            <p>Live Kanban order board, Chart.js sales telemetry, table QR PNG/PDF export, staff RBAC & CSV reports.</p>
            <a routerLink="/login" class="link">Launch Admin Login →</a>
          </div>
          <div class="portal-card">
            <div class="icon-box dark"><lucide-icon [img]="ChefHat" [size]="22"></lucide-icon></div>
            <h3>Kitchen Display (KDS)</h3>
            <p>High-contrast dark kitchen board with live wait timers, audio chimes, and instant status sync.</p>
            <a routerLink="/login" class="link">Launch KDS Portal →</a>
          </div>
          <div class="portal-card">
            <div class="icon-box emerald"><lucide-icon [img]="BellRing" [size]="22"></lucide-icon></div>
            <h3>Table Service & QR</h3>
            <p>Water, cleaning, waiter & bill requests with configurable anti-spam cooldowns and staff assignment.</p>
            <a routerLink="/menu/saffron-sage/saffron-t01-token" class="link">Experience Customer Menu →</a>
          </div>
          <div class="portal-card">
            <div class="icon-box amber"><lucide-icon [img]="ShieldCheck" [size]="22"></lucide-icon></div>
            <h3>SaaS Super Admin</h3>
            <p>Provision new restaurant tenants, manage subscription plans, trials, and strict tenant isolation.</p>
            <a routerLink="/login" class="link">Open Super Admin →</a>
          </div>
        </div>
      </section>

      <footer class="foot">
        <span><lucide-icon [img]="Globe" [size]="15"></lucide-icon> Multilingual QR Menus: English • मराठी • हिंदी</span>
        <span>Built with Angular, Express.js, Socket.IO & MySQL</span>
      </footer>
    </div>
  `,
  styles: [`
    .landing {
      min-height: 100vh;
      background: radial-gradient(circle at top right, #eef2ff 0%, #f8fafc 45%, #faf6ee 100%);
      display: flex;
      flex-direction: column;
    }
    .nav {
      max-width: 1240px;
      width: 100%;
      margin: 0 auto;
      padding: 20px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 1.25rem;
      color: #0f172a;
      .brand-badge {
        width: 38px;
        height: 38px;
        border-radius: 11px;
        background: #0f172a;
        color: #ffffff;
        display: grid;
        place-items: center;
      }
    }
    .nav-actions { display: flex; gap: 10px; flex-wrap: wrap; }
    .hero {
      max-width: 1240px;
      width: 100%;
      margin: 24px auto auto;
      padding: 24px;
      display: grid;
      grid-template-columns: 1.1fr 0.9fr;
      gap: 40px;
      align-items: center;
      @media (max-width: 960px) { grid-template-columns: 1fr; }
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 12px;
      border-radius: 999px;
      background: #e0e7ff;
      color: #3730a3;
      font-size: 0.8rem;
      font-weight: 700;
      margin-bottom: 18px;
    }
    h1 {
      font-family: var(--font-serif);
      font-size: clamp(2.1rem, 4vw, 3.25rem);
      line-height: 1.12;
      margin: 0 0 18px;
      color: #0f172a;
    }
    .hero-copy p {
      font-size: 1.05rem;
      line-height: 1.65;
      color: #475569;
      margin: 0 0 28px;
    }
    .hero-cta { display: flex; flex-wrap: wrap; gap: 12px; }
    .df-btn-green {
      background: #1b4332;
      color: #ffffff;
      &:hover { background: #143326; }
    }
    .hero-cards {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      @media (max-width: 560px) { grid-template-columns: 1fr; }
    }
    .portal-card {
      background: rgba(255, 255, 255, 0.9);
      border: 1px solid #e2e8f0;
      border-radius: 18px;
      padding: 20px;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      h3 { margin: 14px 0 6px; font-size: 1rem; font-weight: 700; }
      p { margin: 0 0 14px; font-size: 0.84rem; color: #64748b; line-height: 1.5; flex: 1; }
      .link { font-size: 0.82rem; font-weight: 700; color: #4f46e5; text-decoration: none; }
    }
    .icon-box {
      width: 42px;
      height: 42px;
      border-radius: 12px;
      display: grid;
      place-items: center;
      color: #ffffff;
      &.indigo { background: #4f46e5; }
      &.dark { background: #0f172a; }
      &.emerald { background: #1b4332; }
      &.amber { background: #c9963b; }
    }
    .foot {
      max-width: 1240px;
      width: 100%;
      margin: 40px auto 0;
      padding: 20px 24px;
      border-top: 1px solid #e2e8f0;
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 0.85rem;
      color: #64748b;
      span { display: inline-flex; align-items: center; gap: 6px; }
    }
  `]
})
export class LandingPageComponent {
  readonly QrCode = QrCode;
  readonly ChefHat = ChefHat;
  readonly BarChart3 = BarChart3;
  readonly ShieldCheck = ShieldCheck;
  readonly BellRing = BellRing;
  readonly Globe = Globe;
  readonly ArrowRight = ArrowRight;
  readonly Sparkles = Sparkles;
  readonly Store = Store;
}
