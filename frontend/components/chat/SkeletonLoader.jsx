export default function SkeletonLoader() {
  return (
    <div className="space-y-6 px-4 py-6 max-w-3xl mx-auto">
      {[1, 2, 3].map(i => (
        <div key={i} className={`flex ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}>
          <div className={`rounded-2xl p-4 space-y-2 animate-pulse
            ${i % 2 === 0 ? 'bg-indigo-100 dark:bg-indigo-900/30 w-48' : 'bg-gray-100 dark:bg-gray-800 w-72'}`}>
            <div className="h-3 bg-gray-300 dark:bg-gray-600 rounded w-full" />
            <div className="h-3 bg-gray-300 dark:bg-gray-600 rounded w-4/5" />
            {i % 2 !== 0 && <div className="h-3 bg-gray-300 dark:bg-gray-600 rounded w-3/5" />}
          </div>
        </div>
      ))}
    </div>
  )
}
