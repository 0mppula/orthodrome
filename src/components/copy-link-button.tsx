import { Check, Link } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'

export function CopyLinkButton() {
  const [result, setResult] = useState<'idle' | 'copied' | 'failed'>('idle')

  useEffect(() => {
    if (result === 'idle') return
    const timer = setTimeout(() => setResult('idle'), 2500)
    return () => clearTimeout(timer)
  }, [result])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setResult('copied')
    } catch {
      setResult('failed')
    }
  }

  return (
    <Button size="lg" className="self-start" onClick={copy}>
      {result === 'copied' ? <Check data-icon="inline-start" /> : <Link data-icon="inline-start" />}
      <span aria-live="polite">
        {result === 'idle' && 'Copy link'}
        {result === 'copied' && 'Link copied'}
        {result === 'failed' && 'Couldn’t copy. Use the address bar'}
      </span>
    </Button>
  )
}
