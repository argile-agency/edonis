import { useEffect, useState } from 'react'
import { Check, CheckCircle2, Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '~/components/theme-provider'
import { Button } from '~/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { ShowcaseSection } from './section-header'

const THEMES = [
  { value: 'light', label: 'Clair', icon: Sun },
  { value: 'dark', label: 'Sombre', icon: Moon },
  { value: 'system', label: 'Système', icon: Monitor },
] as const

const CHECKS = [
  'Les contrastes de cette page respectent le niveau AA des WCAG, en thème clair comme en thème sombre.',
  'Tout se fait au clavier : appuyez sur Tab, un contour visible suit chaque élément actif.',
  'Cette page est vérifiée automatiquement par axe dans nos tests.',
]

export function AccessibilitySection() {
  const { theme, setTheme } = useTheme()
  // The server always renders 'system': nothing is pressed until the stored theme is known.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  return (
    <ShowcaseSection
      id="accessibilite"
      title="Accessibilité et thèmes"
      intro="Edonis se lit confortablement de jour comme de nuit, au clavier comme à la souris, avec un lecteur d'écran comme sans."
      components="ThemeProvider, useTheme, Button, Card, :focus-visible"
    >
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-bold">Thème d'affichage</CardTitle>
            <CardDescription>
              Le choix s'applique à tout le site et reste mémorisé sur cet appareil.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div role="group" aria-label="Thème d'affichage" className="flex flex-wrap gap-2">
              {THEMES.map(({ value, label, icon: Icon }) => {
                const pressed = mounted && theme === value
                return (
                  <Button
                    key={value}
                    type="button"
                    variant={pressed ? 'default' : 'outline'}
                    className={pressed ? 'font-bold' : 'font-normal'}
                    aria-pressed={pressed}
                    onClick={() => setTheme(value)}
                  >
                    {pressed && <Check className="h-4 w-4" aria-hidden="true" />}
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {label}
                  </Button>
                )
              })}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-bold">Ce que nous vérifions</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2">
              {CHECKS.map((text) => (
                <li key={text} className="flex items-start gap-2 text-base">
                  <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </ShowcaseSection>
  )
}
