import { Head, Link, useForm, usePage } from '@inertiajs/react'
import { type ComponentProps, FormEvent, useState } from 'react'
import AppHeader from '~/components/layout/app-header'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '~/components/ui/card'
import { Checkbox } from '~/components/ui/checkbox'
import { Eye, EyeOff, BookOpen } from 'lucide-react'

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  )
}

function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
    </svg>
  )
}

type HeaderProps = ComponentProps<typeof AppHeader>
type SharedProps = { appSettings: HeaderProps['appSettings']; menus: HeaderProps['menus'] }

export default function Register() {
  const { data, setData, post, processing, errors } = useForm({
    fullName: '',
    email: '',
    password: '',
    password_confirmation: '',
    termsAccepted: false as boolean,
  })
  const [showPassword, setShowPassword] = useState(false)
  const [showPasswordConfirmation, setShowPasswordConfirmation] = useState(false)
  const { appSettings, menus } = usePage<SharedProps>().props

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    post('/register')
  }

  return (
    <>
      <Head title="Inscription" />

      <div className="min-h-screen flex flex-col bg-background">
        <AppHeader user={null} appSettings={appSettings} menus={menus} />
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-muted"
        >
          <div className="max-w-md w-full space-y-8">
            {/* Logo et titre */}
            <div className="text-center">
              <div className="mx-auto h-16 w-16 bg-primary rounded-full flex items-center justify-center">
                <BookOpen className="h-10 w-10 text-primary-foreground" />
              </div>
              <h1 className="mt-6 text-3xl font-bold">Edonis LMS</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Créez votre compte pour accéder aux cours
              </p>
            </div>

            {/* Formulaire */}
            <Card>
              <CardHeader>
                <CardTitle>Inscription</CardTitle>
                <CardDescription>Créez votre compte en quelques étapes</CardDescription>
              </CardHeader>
              <form onSubmit={handleSubmit}>
                <CardContent className="space-y-4">
                  {/* Nom complet */}
                  <div className="space-y-2">
                    <Label htmlFor="fullName">Nom complet</Label>
                    <Input
                      type="text"
                      id="fullName"
                      aria-describedby={errors.fullName ? 'fullName-error' : undefined}
                      aria-invalid={errors.fullName ? true : undefined}
                      value={data.fullName}
                      onChange={(e) => setData('fullName', e.target.value)}
                      placeholder="Jean Dupont"
                      required
                    />
                    {errors.fullName && (
                      <p id="fullName-error" className="text-sm text-destructive">
                        {errors.fullName}
                      </p>
                    )}
                  </div>

                  {/* Email */}
                  <div className="space-y-2">
                    <Label htmlFor="email">Adresse email</Label>
                    <Input
                      type="email"
                      id="email"
                      aria-describedby={errors.email ? 'email-error' : undefined}
                      aria-invalid={errors.email ? true : undefined}
                      value={data.email}
                      onChange={(e) => setData('email', e.target.value)}
                      placeholder="vous@example.com"
                      required
                    />
                    {errors.email && (
                      <p id="email-error" className="text-sm text-destructive">
                        {errors.email}
                      </p>
                    )}
                  </div>

                  {/* Mot de passe */}
                  <div className="space-y-2">
                    <Label htmlFor="password">Mot de passe</Label>
                    <div className="relative">
                      <Input
                        type={showPassword ? 'text' : 'password'}
                        id="password"
                        aria-describedby={errors.password ? 'password-error' : undefined}
                        aria-invalid={errors.password ? true : undefined}
                        value={data.password}
                        onChange={(e) => setData('password', e.target.value)}
                        placeholder="••••••••"
                        required
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setShowPassword(!showPassword)}
                        aria-label={
                          showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'
                        }
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">Minimum 8 caractères</p>
                    {errors.password && (
                      <p id="password-error" className="text-sm text-destructive">
                        {errors.password}
                      </p>
                    )}
                  </div>

                  {/* Confirmation mot de passe */}
                  <div className="space-y-2">
                    <Label htmlFor="password_confirmation">Confirmer le mot de passe</Label>
                    <div className="relative">
                      <Input
                        type={showPasswordConfirmation ? 'text' : 'password'}
                        id="password_confirmation"
                        aria-describedby={
                          errors.password_confirmation ? 'password_confirmation-error' : undefined
                        }
                        aria-invalid={errors.password_confirmation ? true : undefined}
                        value={data.password_confirmation}
                        onChange={(e) => setData('password_confirmation', e.target.value)}
                        placeholder="••••••••"
                        required
                        className="pr-10"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setShowPasswordConfirmation(!showPasswordConfirmation)}
                        aria-label={
                          showPasswordConfirmation
                            ? 'Masquer la confirmation du mot de passe'
                            : 'Afficher la confirmation du mot de passe'
                        }
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent"
                      >
                        {showPasswordConfirmation ? (
                          <EyeOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Eye className="h-4 w-4 text-muted-foreground" />
                        )}
                      </Button>
                    </div>
                    {errors.password_confirmation && (
                      <p id="password_confirmation-error" className="text-sm text-destructive">
                        {errors.password_confirmation}
                      </p>
                    )}
                  </div>

                  {/* Conditions d'utilisation */}
                  <div className="flex items-start space-x-2">
                    <Checkbox
                      id="terms"
                      aria-describedby={errors.termsAccepted ? 'terms-error' : undefined}
                      aria-invalid={errors.termsAccepted ? true : undefined}
                      checked={data.termsAccepted}
                      onCheckedChange={(checked) => setData('termsAccepted', checked === true)}
                      required
                    />
                    <Label
                      htmlFor="terms"
                      className="text-sm font-normal leading-relaxed cursor-pointer"
                    >
                      J'accepte les{' '}
                      <Link href="/privacy" className="text-primary hover:underline">
                        conditions d'utilisation
                      </Link>{' '}
                      et la{' '}
                      <Link href="/privacy" className="text-primary hover:underline">
                        politique de confidentialité
                      </Link>
                    </Label>
                  </div>
                  {errors.termsAccepted && (
                    <p id="terms-error" className="text-sm text-destructive">
                      {errors.termsAccepted}
                    </p>
                  )}
                </CardContent>

                <CardFooter className="flex flex-col space-y-4">
                  {/* Bouton d'inscription */}
                  <Button type="submit" disabled={processing} className="w-full font-bold">
                    {processing ? 'Inscription en cours...' : 'Créer mon compte'}
                  </Button>

                  {/* Séparateur OAuth */}
                  <div className="relative w-full">
                    <div className="absolute inset-0 flex items-center">
                      <span className="w-full border-t" />
                    </div>
                    <div className="relative flex justify-center text-xs uppercase">
                      <span className="bg-card px-2 text-muted-foreground">Ou continuer avec</span>
                    </div>
                  </div>

                  {/* Boutons sociaux */}
                  <div className="grid grid-cols-2 gap-3 w-full">
                    <a href="/auth/google/redirect">
                      <Button variant="outline" type="button" className="w-full gap-2">
                        <GoogleIcon className="h-4 w-4" />
                        Google
                      </Button>
                    </a>
                    <a href="/auth/github/redirect">
                      <Button variant="outline" type="button" className="w-full gap-2">
                        <GitHubIcon className="h-4 w-4" />
                        GitHub
                      </Button>
                    </a>
                  </div>

                  {/* Lien vers connexion */}
                  <p className="text-sm text-center text-muted-foreground">
                    Vous avez déjà un compte ?{' '}
                    <Link href="/login" className="font-medium text-primary hover:underline">
                      Se connecter
                    </Link>
                  </p>
                </CardFooter>
              </form>
            </Card>

            {/* Lien vers accueil */}
            <div className="text-center">
              <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
                ← Retour à l'accueil
              </Link>
            </div>
          </div>
        </main>
      </div>
    </>
  )
}
