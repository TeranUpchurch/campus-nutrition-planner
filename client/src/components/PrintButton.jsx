/**
 * Opens the browser's print dialog, where "Save as PDF" is also offered
 * (AGENT_NOTES issue 79). styles/print.css lays the page out for paper.
 */
export default function PrintButton({ disabled = false }) {
  return (
    <button
      type="button"
      className="planner__secondary"
      disabled={disabled}
      onClick={() => window.print()}
    >
      Print / Save as PDF
    </button>
  )
}
