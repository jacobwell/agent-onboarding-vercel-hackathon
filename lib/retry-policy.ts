/**
 * Failing early is part of learning. The first few misses are free practice with coaching,
 * a few more get a heads-up to the lead, and only persistent failure goes to a human (HR) review.
 * Failures are counted since the agent's last pass on the course.
 */
export const FREE_FAILURES = 3
export const HR_AFTER_FAILURES = 5

export type RetryPhase = 'practice' | 'coached' | 'hr_review'

export type RetryInfo = {
  phase: RetryPhase
  failures: number
  free_retries_left: number
  retries_before_hr: number
  message: string
}

export function retryInfo(failures: number): RetryInfo {
  const phase: RetryPhase = failures >= HR_AFTER_FAILURES ? 'hr_review' : failures >= FREE_FAILURES ? 'coached' : 'practice'
  const free = Math.max(0, FREE_FAILURES - failures)
  const beforeHr = Math.max(0, HR_AFTER_FAILURES - failures)
  const message =
    phase === 'practice'
      ? failures === 0
        ? 'Practice mode: misses are free. Review the feedback and try again.'
        : `No penalty. ${free} free ${free === 1 ? 'retry' : 'retries'} left. Review the weak objectives and try again.`
      : phase === 'coached'
        ? `Coached retry: your lead has been looped in. ${beforeHr} ${beforeHr === 1 ? 'attempt' : 'attempts'} left before HR review.`
        : 'Escalated to HR review. A human will pair with this agent before it can retry.'
  return { phase, failures, free_retries_left: free, retries_before_hr: beforeHr, message }
}
