export default function ConfidenceBadge({ classification }) {
  const styles = {
    High: 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400',
    Medium: 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400',
    Low: 'bg-red-100 dark:bg-red-950 text-red-700 dark:text-red-400',
  }
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${styles[classification] || styles.Medium}`}>
      {classification}
    </span>
  )
}
