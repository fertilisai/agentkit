'use client'

import type { ContextStatsProps } from './types.js'

/**
 * Format number with commas
 */
function formatNumber(num: number): string {
  return num.toLocaleString()
}

const styles = {
  container: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSize: '12px',
    color: '#e5e7eb',
    height: '100%',
    overflow: 'auto',
    padding: '12px',
  } as const,
  header: {
    fontWeight: 600,
    fontSize: '13px',
    marginBottom: '16px',
  } as const,
  utilizationSection: {
    marginBottom: '20px',
  } as const,
  utilizationLabel: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: '8px',
  } as const,
  utilizationValue: {
    fontWeight: 600,
  } as const,
  progressBar: {
    height: '24px',
    backgroundColor: '#374151',
    borderRadius: '12px',
    overflow: 'hidden',
    position: 'relative',
  } as const,
  progressFill: {
    height: '100%',
    borderRadius: '12px',
    transition: 'width 0.3s ease',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 600,
    fontSize: '11px',
  } as const,
  statsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '12px',
    marginBottom: '20px',
  } as const,
  statCard: {
    backgroundColor: '#1f2937',
    borderRadius: '8px',
    padding: '12px',
  } as const,
  statLabel: {
    color: '#9ca3af',
    fontSize: '11px',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: '4px',
  } as const,
  statValue: {
    fontSize: '18px',
    fontWeight: 600,
  } as const,
  infoSection: {
    borderTop: '1px solid #374151',
    paddingTop: '16px',
  } as const,
  infoItem: {
    display: 'flex',
    justifyContent: 'space-between',
    padding: '8px 0',
    borderBottom: '1px solid #1f2937',
  } as const,
  infoLabel: {
    color: '#9ca3af',
  } as const,
  infoValue: {
    fontWeight: 500,
  } as const,
  empty: {
    color: '#6b7280',
    textAlign: 'center',
    padding: '24px',
  } as const,
  legend: {
    display: 'flex',
    gap: '16px',
    marginTop: '12px',
    justifyContent: 'center',
  } as const,
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '11px',
    color: '#9ca3af',
  } as const,
  legendDot: {
    width: '8px',
    height: '8px',
    borderRadius: '50%',
  } as const,
}

/**
 * Get utilization color
 */
function getUtilizationColor(utilization: number): string {
  if (utilization < 0.5) return '#22c55e' // Green
  if (utilization < 0.75) return '#eab308' // Yellow
  if (utilization < 0.9) return '#f97316' // Orange
  return '#ef4444' // Red
}

/**
 * Context stats component
 */
export function ContextStats({ stats }: ContextStatsProps) {
  if (!stats) {
    return (
      <div style={styles.container}>
        <div style={styles.header}>Context Window</div>
        <div style={styles.empty as React.CSSProperties}>No context statistics available</div>
      </div>
    )
  }

  const utilizationPercent = Math.round(stats.utilization * 100)
  const utilizationColor = getUtilizationColor(stats.utilization)

  return (
    <div style={styles.container}>
      <div style={styles.header}>Context Window</div>

      <div style={styles.utilizationSection}>
        <div style={styles.utilizationLabel}>
          <span>Context Utilization</span>
          <span style={styles.utilizationValue}>{utilizationPercent}%</span>
        </div>
        <div style={styles.progressBar as React.CSSProperties}>
          <div
            style={{
              ...styles.progressFill,
              width: `${Math.max(utilizationPercent, 10)}%`,
              backgroundColor: utilizationColor,
            }}
          >
            {utilizationPercent > 20 && `${utilizationPercent}%`}
          </div>
        </div>
        <div style={styles.legend}>
          <div style={styles.legendItem}>
            <div style={{ ...styles.legendDot, backgroundColor: '#22c55e' }} />
            <span>Low (&lt;50%)</span>
          </div>
          <div style={styles.legendItem}>
            <div style={{ ...styles.legendDot, backgroundColor: '#eab308' }} />
            <span>Medium (50-75%)</span>
          </div>
          <div style={styles.legendItem}>
            <div style={{ ...styles.legendDot, backgroundColor: '#ef4444' }} />
            <span>High (&gt;90%)</span>
          </div>
        </div>
      </div>

      <div style={styles.statsGrid}>
        <div style={styles.statCard}>
          <div style={styles.statLabel as React.CSSProperties}>Messages</div>
          <div style={styles.statValue}>{stats.messageCount}</div>
        </div>
        <div style={styles.statCard}>
          <div style={styles.statLabel as React.CSSProperties}>Tokens Used</div>
          <div style={styles.statValue}>{formatNumber(stats.tokenCount)}</div>
        </div>
        <div style={styles.statCard}>
          <div style={styles.statLabel as React.CSSProperties}>Max Tokens</div>
          <div style={styles.statValue}>{formatNumber(stats.maxTokens)}</div>
        </div>
        <div style={styles.statCard}>
          <div style={styles.statLabel as React.CSSProperties}>Available</div>
          <div style={styles.statValue}>{formatNumber(stats.maxTokens - stats.tokenCount)}</div>
        </div>
      </div>

      <div style={styles.infoSection}>
        <div style={styles.infoItem}>
          <span style={styles.infoLabel}>Strategy</span>
          <span style={styles.infoValue}>{stats.strategy}</span>
        </div>
        <div style={styles.infoItem}>
          <span style={styles.infoLabel}>Summaries Created</span>
          <span style={styles.infoValue}>{stats.summaries}</span>
        </div>
        <div style={styles.infoItem}>
          <span style={styles.infoLabel}>Prunes Performed</span>
          <span style={styles.infoValue}>{stats.prunes}</span>
        </div>
      </div>
    </div>
  )
}
