'use client'

import { useState } from 'react'
import { IconArrowRight, IconLoader2, IconSparkles } from '@tabler/icons-react'
import { Button } from '@/components/Button'
import { Input } from '@/components/Input'
import { AUTH_LIMITS, validateAuthForm } from '../validation'

const FIELDS = {
  name: {
    label: 'Nama',
    type: 'text',
    placeholder: 'Nama kamu',
    autoComplete: 'name',
    maxLength: AUTH_LIMITS.nameMax,
  },
  email: {
    label: 'Email',
    type: 'email',
    placeholder: 'nama@email.com',
    autoComplete: 'email',
    inputMode: 'email',
    maxLength: AUTH_LIMITS.emailMax,
  },
  password: {
    label: 'Password',
    type: 'password',
    maxLength: AUTH_LIMITS.passwordMax,
  },
}

const MODES = {
  login: {
    fields: ['email', 'password'],
    password: { placeholder: '••••••••', autoComplete: 'current-password' },
    submit: { variant: 'sambal', label: 'Masuk', icon: IconArrowRight },
  },
  register: {
    fields: ['name', 'email', 'password'],
    password: { placeholder: 'Minimal 8 karakter', autoComplete: 'new-password' },
    submit: { variant: 'daun', label: 'Daftar akun', icon: IconSparkles },
  },
}

/**
 * Form masuk atau daftar dengan validasi di klien.
 * Error per field muncul setelah submit dan hilang saat field diubah.
 */
export function AuthForm({ mode, idPrefix, pending, disabled, onSubmit, onChange }) {
  const config = MODES[mode]
  const [values, setValues] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const SubmitIcon = pending ? IconLoader2 : config.submit.icon

  async function handleSubmit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const nextErrors = validateAuthForm(mode, values)
    setErrors(nextErrors)
    const firstInvalid = config.fields.find((field) => nextErrors[field])
    if (firstInvalid) {
      form.elements[firstInvalid]?.focus()
      return
    }
    const payload = { email: values.email.trim(), password: values.password }
    if (mode === 'register') payload.name = values.name.trim()
    const ok = await onSubmit(mode, payload)
    if (!ok) setValues((current) => ({ ...current, password: '' }))
  }

  function handleChange(event) {
    const { name, value } = event.target
    setValues((current) => ({ ...current, [name]: value }))
    if (errors[name]) setErrors((current) => ({ ...current, [name]: undefined }))
    onChange?.()
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-3 lg:gap-3.5">
      <fieldset disabled={disabled} className="contents">
        {config.fields.map((field) => (
          <Input
            key={field}
            id={`${idPrefix}-${mode}-${field}`}
            name={field}
            value={values[field]}
            onChange={handleChange}
            error={errors[field]}
            {...FIELDS[field]}
            {...(field === 'password' ? config.password : {})}
          />
        ))}
        <Button type="submit" variant={config.submit.variant} fullWidth className="mt-1">
          {pending ? 'Memproses...' : config.submit.label}
          <SubmitIcon size={20} aria-hidden="true" className={pending ? 'animate-spin' : undefined} />
        </Button>
      </fieldset>
      {mode === 'register' && (
        <p className="text-center text-[11px] text-kopi-soft lg:text-xs">
          Dengan mendaftar, kamu setuju Syarat dan Ketentuan kami
        </p>
      )}
    </form>
  )
}
