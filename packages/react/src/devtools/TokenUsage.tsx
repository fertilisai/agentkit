'use client'

import type { TokenUsageProps } from './types.js'

/**
 * Format number with commas
 */
function formatNumber(num: number): string {
  return num.toLocaleString()
}

/**
 * Calculate percentage
 */
function calculatePercentage(value: number, total: number): number {
  if (total === 0) return 0
  return Math.round((value / total) * 100)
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
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(2, 1fr)',
    gap: '12px',
    marginBottom: '16px',
  } as const,
  card: {
    backgroundColor: '#1f2937',
    borderRadius: '8px',
    padding: '12px',
  } as const,
  cardLabel: {
    color: '#9ca3af',
    fontSize: '11px',
    textTransform: 'uppercase',
    letterSpacing: '0.5px',
    marginBottom: '4px',
  } as const,
  cardValue: {
    fontSize: '20px',
    fontWeight: 600,
  } as const,
  breakdown: {
    marginTop: '16px',
  } as const,
  breakdownTitle: {
    fontWeight: 600,
    marginBottom: '12px',
  } as const,
  barContainer: {
    marginBottom: '12px',
  } as const,
  barHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    marginBottom: '4px',
  } as const,
  barLabel: {
    color: '#9ca3af',
  } as const,
  barValue: {
    fontWeight: 500,
  } as const,
  barTrack: {
    height: '8px',
    backgroundColor: '#374151',
    borderRadius: '4px',
    overflow: 'hidden',
  } as const,
  barFill: {
    height: '100%',
    borderRadius: '4px',
    transition: 'width 0.3s ease',
  } as const,
  metrics: {
    marginTop: '20px',
    borderTop: '1px solid #374151',
    paddingTop: '16px',
  } as const,
  metricsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, 1fr)',
    gap: '12px',
  } as const,
  metricCard: {
    backgroundColor: '#1f2937',
    borderRadius: '6px',
    padding: '10px',
    textAlign: 'center',
  } as const,
  metricValue: {
    fontSize: '16px',
    fontWeight: 600,
  } as const,
  metricLabel: {
    color: '#9ca3af',
    fontSize: '10px',
    textTransform: 'uppercase',
    marginTop: '4px',
  } as const,
}

/**
 * Token usage component
 */
export function TokenUsage({ usage, metrics, detailed = true }: TokenUsageProps) {
  const inputPercent = calculatePercentage(usage.inputTokens, usage.totalTokens)
  const outputPercent = calculatePercentage(usage.outputTokens, usage.totalTokens)

  return (
    <div style={styles.container}>
      <div style={styles.header}>Token Usage</div>

      <div style={styles.grid}>
        <div style={styles.card}>
          <div style={styles.cardLabel as React.CSSProperties}>Total Tokens</div>
          <div style={styles.cardValue}>{formatNumber(usage.totalTokens)}</div>
        </div>
        <div style={styles.card}>
          <div style={styles.cardLabel as React.CSSProperties}>Input / Output</div>
          <div style={styles.cardValue}>
            {formatNumber(usage.inputTokens)} / {formatNumber(usage.outputTokens)}
          </div>
        </div>
      </div>

      {detailed && (
        <div style={styles.breakdown}>
          <div style={styles.breakdownTitle}>Breakdown</div>

          <div style={styles.barContainer}>
            <div style={styles.barHeader}>
              <span style={styles.barLabel}>Input Tokens</span>
              <span style={styles.barValue}>
                {formatNumber(usage.inputTokens)} ({inputPercent}%)
              </span>
            </div>
            <div style={styles.barTrack}>
              <div
                style={{
                  ...styles.barFill,
                  width: `${inputPercent}%`,
                  backgroundColor: '#3b82f6',
                }}
              />
            </div>
          </div>

          <div style={styles.barContainer}>
            <div style={styles.barHeader}>
              <span style={styles.barLabel}>Output Tokens</span>
              <span style={styles.barValue}>
                {formatNumber(usage.outputTokens)} ({outputPercent}%)
              </span>
            </div>
            <div style={styles.barTrack}>
              <div
                style={{
                  ...styles.barFill,
                  width: `${outputPercent}%`,
                  backgroundColor: '#22c55e',
                }}
              />
            </div>
          </div>

          {usage.cacheReadTokens !== undefined && usage.cacheReadTokens > 0 && (
            <div style={styles.barContainer}>
              <div style={styles.barHeader}>
                <span style={styles.barLabel}>Cache Read</span>
                <span style={styles.barValue}>{formatNumber(usage.cacheReadTokens)}</span>
              </div>
              <div style={styles.barTrack}>
                <div
                  style={{
                    ...styles.barFill,
                    width: `${calculatePercentage(usage.cacheReadTokens, usage.totalTokens)}%`,
                    backgroundColor: '#8b5cf6',
                  }}
                />
              </div>
            </div>
          )}

          {usage.cacheWriteTokens !== undefined && usage.cacheWriteTokens > 0 && (
            <div style={styles.barContainer}>
              <div style={styles.barHeader}>
                <span style={styles.barLabel}>Cache Write</span>
                <span style={styles.barValue}>{formatNumber(usage.cacheWriteTokens)}</span>
              </div>
              <div style={styles.barTrack}>
                <div
                  style={{
                    ...styles.barFill,
                    width: `${calculatePercentage(usage.cacheWriteTokens, usage.totalTokens)}%`,
                    backgroundColor: '#f59e0b',
                  }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {metrics && (
        <div style={styles.metrics}>
          <div style={styles.breakdownTitle}>Session Metrics</div>
          <div style={styles.metricsGrid}>
            <div style={styles.metricCard as React.CSSProperties}>
              <div style={styles.metricValue}>{metrics.turns?.total || 0}</div>
              <div style={styles.metricLabel as React.CSSProperties}>Turns</div>
            </div>
            <div style={styles.metricCard as React.CSSProperties}>
              <div style={styles.metricValue}>{metrics.toolCalls?.total || 0}</div>
              <div style={styles.metricLabel as React.CSSProperties}>Tool Calls</div>
            </div>
            <div style={styles.metricCard as React.CSSProperties}>
              <div style={styles.metricValue}>{metrics.toolCalls?.failed || 0}</div>
              <div style={styles.metricLabel as React.CSSProperties}>Errors</div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
