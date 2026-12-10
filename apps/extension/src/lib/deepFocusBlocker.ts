/**
 * Deep Focus Blocker
 * Handles enhanced blocking logic for Deep Focus Mode including:
 * - Wildcard matching (*.example.com)
 * - Custom block screen display
 * - Block attempt logging
 */

import { BlockedSite, EnforcementEvent } from './deepFocusTypes';
import { SessionManager } from './sessionManager';

export class DeepFocusBlocker {
  private sessionManager: SessionManager;
  private readonly BLOCK_ATTEMPTS_LOG_KEY = 'deepFocusBlockAttempts';
  private readonly ENFORCEMENT_EVENTS_KEY = 'deepFocusEnforcementEvents';
  private readonly MAX_LOG_ENTRIES = 500;

  constructor(sessionManager: SessionManager) {
    this.sessionManager = sessionManager;
  }

  /**
   * Check if a URL matches any blocked site rule (with wildcard support)
   */
  matchesBlockedSite(
    url: string,
    blockedSites: BlockedSite[],
  ): BlockedSite | null {
    try {
      const urlObj = new URL(url);
      const hostname = urlObj.hostname;

      for (const site of blockedSites) {
        if (site.isWildcard) {
          // Wildcard matching: *.example.com
          const pattern = site.url.replace(/^\*\./, '');
          if (hostname === pattern || hostname.endsWith('.' + pattern)) {
            return site;
          }
        } else {
          // Exact domain matching
          if (
            hostname === site.url ||
            hostname === `www.${site.url}` ||
            hostname.endsWith(`.${site.url}`)
          ) {
            return site;
          }
        }
      }
      return null;
    } catch (error) {
      console.error('Error matching blocked site:', error);
      return null;
    }
  }

  /**
   * Create wildcard blocking rules for Deep Focus (*.example.com)
   */
  createWildcardRules(blockedSites: BlockedSite[], ruleIdStart: number): any[] {
    const rules: any[] = [];

    blockedSites.forEach((site, index) => {
      const baseRuleId = ruleIdStart + index * 3;

      if (site.isWildcard) {
        // Wildcard pattern: *.example.com
        const domain = site.url.replace(/^\*\./, '');

        // Rule 1: Block subdomain.example.com (with wildcard)
        rules.push({
          id: baseRuleId,
          priority: 1,
          action: {
            type: 'block',
          },
          condition: {
            urlFilter: `*://*.${domain}/*`,
            resourceTypes: ['main_frame'],
          },
        });

        // Rule 2: Block example.com (exact domain)
        rules.push({
          id: baseRuleId + 1,
          priority: 1,
          action: {
            type: 'block',
          },
          condition: {
            urlFilter: `*://${domain}/*`,
            resourceTypes: ['main_frame'],
          },
        });

        // Rule 3: Block www.example.com (common variant)
        rules.push({
          id: baseRuleId + 2,
          priority: 1,
          action: {
            type: 'block',
          },
          condition: {
            urlFilter: `*://www.${domain}/*`,
            resourceTypes: ['main_frame'],
          },
        });
      } else {
        // Non-wildcard: exact domain and subdomains
        rules.push({
          id: baseRuleId,
          priority: 1,
          action: {
            type: 'block',
          },
          condition: {
            urlFilter: `*://${site.url}/*`,
            resourceTypes: ['main_frame'],
          },
        });

        rules.push({
          id: baseRuleId + 1,
          priority: 1,
          action: {
            type: 'block',
          },
          condition: {
            urlFilter: `*://*.${site.url}/*`,
            resourceTypes: ['main_frame'],
          },
        });

        rules.push({
          id: baseRuleId + 2,
          priority: 1,
          action: {
            type: 'block',
          },
          condition: {
            urlFilter: `*://www.${site.url}/*`,
            resourceTypes: ['main_frame'],
          },
        });
      }
    });

    return rules;
  }

  /**
   * Log a blocked attempt during Deep Focus
   */
  async logBlockAttempt(url: string, blockedSiteId: string): Promise<void> {
    try {
      const currentSession = this.sessionManager.getCurrentSession();
      if (!currentSession) return;

      // Record in session
      await this.sessionManager.recordBlockAttempt();

      // Log to storage for analytics
      const logs = await this.getBlockAttemptLogs();
      logs.push({
        id: crypto.randomUUID(),
        sessionId: currentSession.id,
        timestamp: Date.now(),
        url,
        blockedSiteId,
        userAction: null,
      });

      // Keep only recent logs
      if (logs.length > this.MAX_LOG_ENTRIES) {
        logs.splice(0, logs.length - this.MAX_LOG_ENTRIES);
      }

      await chrome.storage.local.set({ [this.BLOCK_ATTEMPTS_LOG_KEY]: logs });
    } catch (error) {
      console.error('Failed to log block attempt:', error);
    }
  }

  /**
   * Get all block attempt logs
   */
  async getBlockAttemptLogs(): Promise<any[]> {
    try {
      const result = await chrome.storage.local.get([
        this.BLOCK_ATTEMPTS_LOG_KEY,
      ]);
      return result[this.BLOCK_ATTEMPTS_LOG_KEY] || [];
    } catch (error) {
      console.error('Failed to retrieve block attempt logs:', error);
      return [];
    }
  }

  /**
   * Log enforcement event (tab switch, idle timeout, etc.)
   */
  async logEnforcementEvent(
    event: Omit<EnforcementEvent, 'id'>,
  ): Promise<void> {
    try {
      const events = await this.getEnforcementEvents();
      events.push({
        ...event,
        id: crypto.randomUUID(),
      });

      // Keep only recent events
      if (events.length > this.MAX_LOG_ENTRIES) {
        events.splice(0, events.length - this.MAX_LOG_ENTRIES);
      }

      await chrome.storage.local.set({ [this.ENFORCEMENT_EVENTS_KEY]: events });
    } catch (error) {
      console.error('Failed to log enforcement event:', error);
    }
  }

  /**
   * Get all enforcement events
   */
  async getEnforcementEvents(): Promise<EnforcementEvent[]> {
    try {
      const result = await chrome.storage.local.get([
        this.ENFORCEMENT_EVENTS_KEY,
      ]);
      return result[this.ENFORCEMENT_EVENTS_KEY] || [];
    } catch (error) {
      console.error('Failed to retrieve enforcement events:', error);
      return [];
    }
  }

  /**
   * Clear old logs (older than 30 days)
   */
  async clearOldLogs(): Promise<void> {
    try {
      const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;

      const logs = await this.getBlockAttemptLogs();
      const recentLogs = logs.filter((log) => log.timestamp > thirtyDaysAgo);
      await chrome.storage.local.set({
        [this.BLOCK_ATTEMPTS_LOG_KEY]: recentLogs,
      });

      const events = await this.getEnforcementEvents();
      const recentEvents = events.filter(
        (event) => event.timestamp > thirtyDaysAgo,
      );
      await chrome.storage.local.set({
        [this.ENFORCEMENT_EVENTS_KEY]: recentEvents,
      });
    } catch (error) {
      console.error('Failed to clear old logs:', error);
    }
  }
}
