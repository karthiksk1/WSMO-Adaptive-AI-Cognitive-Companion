import { useState } from 'react'
import { ThumbsUp, ThumbsDown } from 'lucide-react'
import { sendFeedback } from '../../lib/api'
import toast from 'react-hot-toast'

export default function FeedbackButtons({ turnId }) {
  const [selected, setSelected] = useState(null)

  const handle = async (positive) => {
    if (selected !== null) return
    setSelected(positive)
    try {
      await sendFeedback({ turn_id: turnId, positive })
    } catch {
      toast.error('Could not save feedback')
    }
  }

  return (
    <div className="flex items-center gap-1 mt-2">
      <button onClick={() => handle(true)}
        className={`p-1.5 rounded-lg transition ${selected === true ? 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800'}`}>
        <ThumbsUp className="w-3.5 h-3.5" />
      </button>
      <button onClick={() => handle(false)}
        className={`p-1.5 rounded-lg transition ${selected === false ? 'text-red-600 bg-red-50 dark:bg-red-950/30' : 'text-gray-400 hover:text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800'}`}>
        <ThumbsDown className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
