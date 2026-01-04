'use client'

import { useState } from 'react'
import type { MemoryViewerProps } from './types.js'

/**
 * Format date for display
 */
function formatDate(date: Date): string {
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * Get memory item type icon
 */
function getTypeIcon(type: string): string {
  switch (type) {
    case 'fact':
      return '📝'
    case 'preference':
      return '⚙️'
    case 'context':
      return '💭'
    case 'tool_result':
      return '🔧'
    default:
      return '📌'
  }
}

const styles = {
  container: {
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSize: '12px',
    color: '#e5e7eb',
    height: '100%',
    overflow: 'auto',
    display: 'flex',
    flexDirection: 'column',
  } as const,
  tabs: {
    display: 'flex',
    borderBottom: '1px solid #374151',
  } as const,
  tab: {
    padding: '10px 16px',
    cursor: 'pointer',
    borderBottom: '2px solid transparent',
    color: '#9ca3af',
  } as const,
  tabActive: {
    color: '#e5e7eb',
    borderBottomColor: '#3b82f6',
  } as const,
  content: {
    flex: 1,
    overflow: 'auto',
    padding: '12px',
  } as const,
  section: {
    marginBottom: '16px',
  } as const,
  sectionHeader: {
    fontWeight: 600,
    fontSize: '13px',
    marginBottom: '12px',
  } as const,
  itemList: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  } as const,
  item: {
    backgroundColor: '#1f2937',
    borderRadius: '6px',
    padding: '10px 12px',
  } as const,
  itemHeader: {
    display: 'flex',
    alignItems: 'center',
    marginBottom: '4px',
  } as const,
  itemIcon: {
    marginRight: '8px',
  } as const,
  itemType: {
    fontSize: '10px',
    textTransform: 'uppercase',
    color: '#9ca3af',
    marginRight: '8px',
  } as const,
  itemDate: {
    fontSize: '10px',
    color: '#6b7280',
    marginLeft: 'auto',
  } as const,
  itemContent: {
    color: '#d1d5db',
    lineHeight: 1.4,
  } as const,
  itemTags: {
    display: 'flex',
    gap: '4px',
    marginTop: '6px',
    flexWrap: 'wrap',
  } as const,
  tag: {
    fontSize: '10px',
    backgroundColor: '#374151',
    padding: '2px 6px',
    borderRadius: '4px',
    color: '#9ca3af',
  } as const,
  checkpoint: {
    backgroundColor: '#1f2937',
    borderRadius: '6px',
    padding: '12px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: '8px',
  } as const,
  checkpointInfo: {
    flex: 1,
  } as const,
  checkpointId: {
    fontWeight: 500,
    marginBottom: '4px',
  } as const,
  checkpointMeta: {
    fontSize: '11px',
    color: '#9ca3af',
  } as const,
  restoreButton: {
    backgroundColor: '#3b82f6',
    color: 'white',
    border: 'none',
    borderRadius: '4px',
    padding: '6px 12px',
    cursor: 'pointer',
    fontSize: '11px',
    fontWeight: 500,
  } as const,
  empty: {
    color: '#6b7280',
    textAlign: 'center',
    padding: '24px',
  } as const,
}

type TabType = 'items' | 'checkpoints'

/**
 * Memory viewer component
 */
export function MemoryViewer({ items, checkpoints, onRestoreCheckpoint }: MemoryViewerProps) {
  const [activeTab, setActiveTab] = useState<TabType>('items')

  return (
    <div style={styles.container}>
      <div style={styles.tabs}>
        <div
          style={{
            ...styles.tab,
            ...(activeTab === 'items' ? styles.tabActive : {}),
          }}
          onClick={() => setActiveTab('items')}
        >
          Memory Items ({items.length})
        </div>
        <div
          style={{
            ...styles.tab,
            ...(activeTab === 'checkpoints' ? styles.tabActive : {}),
          }}
          onClick={() => setActiveTab('checkpoints')}
        >
          Checkpoints ({checkpoints.length})
        </div>
      </div>

      <div style={styles.content}>
        {activeTab === 'items' && (
          <div>
            {items.length === 0 ? (
              <div style={styles.empty as React.CSSProperties}>No memory items yet</div>
            ) : (
              <div style={styles.itemList as React.CSSProperties}>
                {items.map((item) => (
                  <div key={item.id} style={styles.item}>
                    <div style={styles.itemHeader}>
                      <span style={styles.itemIcon}>{getTypeIcon(item.type)}</span>
                      <span style={styles.itemType as React.CSSProperties}>{item.type}</span>
                      <span style={styles.itemDate}>{formatDate(item.timestamp)}</span>
                    </div>
                    <div style={styles.itemContent}>{item.content}</div>
                    {(() => {
                      const tags = item.metadata?.['tags']
                      if (Array.isArray(tags) && tags.length > 0) {
                        return (
                          <div style={styles.itemTags as React.CSSProperties}>
                            {tags.map((tag: unknown, i: number) => (
                              <span key={i} style={styles.tag}>
                                {String(tag)}
                              </span>
                            ))}
                          </div>
                        )
                      }
                      return null
                    })()}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'checkpoints' && (
          <div>
            {checkpoints.length === 0 ? (
              <div style={styles.empty as React.CSSProperties}>No checkpoints available</div>
            ) : (
              <div>
                {checkpoints.map((cp) => (
                  <div key={cp.id} style={styles.checkpoint}>
                    <div style={styles.checkpointInfo}>
                      <div style={styles.checkpointId}>
                        {cp.id.slice(0, 8)}...
                      </div>
                      <div style={styles.checkpointMeta}>
                        {formatDate(cp.timestamp)} • {cp.messages?.length || 0} messages
                      </div>
                    </div>
                    {onRestoreCheckpoint && (
                      <button
                        style={styles.restoreButton}
                        onClick={() => onRestoreCheckpoint(cp.id)}
                      >
                        Restore
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
