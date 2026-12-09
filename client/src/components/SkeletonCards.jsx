import './SkeletonCards.css'

/**
 * Grey placeholder cards shaped like the content that is loading (plan task U9),
 * so the page does not jump when it arrives. Hidden from screen readers: the
 * loading message next to it says what is happening.
 */
export default function SkeletonCards({ count = 3, className = '' }) {
  return (
    <div className={`skeleton ${className}`.trim()} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="skeleton__card" key={index}>
          <span className="skeleton__line skeleton__line--title" />
          <span className="skeleton__line" />
          <span className="skeleton__line skeleton__line--short" />
        </div>
      ))}
    </div>
  )
}
