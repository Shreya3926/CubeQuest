import { useCube } from '@/hooks/useCube'

/**
 * LevelSelect.tsx
 * ---------------
 * Phase 7: shows star ratings (★★★ / ★★☆ / ★☆☆) earned per level,
 * loaded from localStorage via GameManager's `bestStarsMap`. Cards for
 * never-completed levels show empty stars. Locked levels remain inert.
 */

function BestStars({ stars }: { stars: 0 | 1 | 2 | 3 }) {
  if (stars === 0) return null
  return (
    <div className="cq-level-card-stars" aria-label={`Best: ${stars} out of 3 stars`}>
      {([1, 2, 3] as const).map((i) => (
        <span
          key={i}
          className={i <= stars ? 'cq-card-star--filled' : 'cq-card-star--hollow'}
          aria-hidden="true"
        >
          {i <= stars ? '★' : '☆'}
        </span>
      ))}
    </div>
  )
}

export default function LevelSelect() {
  const { levels, loadLevel } = useCube()

  return (
    <div className="cq-level-select">
      <div className="cq-level-select-heading">
        <div className="cq-level-select-eyebrow">CubeQuest</div>
        <h1 className="cq-level-select-title">Level Select</h1>
      </div>

      <div className="cq-level-grid">
        {levels.map((level) => (
          <div key={level.id} className="cq-level-card" data-locked={!level.unlocked}>
            <div className="cq-level-card-number">{String(level.order).padStart(2, '0')}</div>
            <div className="cq-level-card-name">{level.name}</div>
            <div className="cq-level-card-difficulty">{level.difficultyLabel}</div>
            <div className="cq-level-card-description">{level.description}</div>

            {level.unlocked ? (
              <>
                {/* Best-star display — shown only after first completion */}
                <BestStars stars={level.bestStars} />

                <div className="cq-level-card-status" data-completed={level.completed}>
                  {level.completed ? '✓ Completed' : 'Not yet solved'}
                </div>
                <button className="cq-level-card-button" onClick={() => loadLevel(level.id)}>
                  {level.completed ? 'Replay' : 'Play'}
                </button>
              </>
            ) : (
              <div className="cq-level-card-status">🔒 Complete Level {level.order - 1} to unlock</div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
