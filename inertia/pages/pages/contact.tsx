import { Head, Link, useForm } from '@inertiajs/react'
import type { ComponentProps, FormEvent } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '~/components/ui/card'
import { Button } from '~/components/ui/button'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import { Textarea } from '~/components/ui/textarea'
import { ChevronLeft, Mail, Send } from 'lucide-react'
import AppLayout from '~/components/layout/app-layout'

type LayoutProps = ComponentProps<typeof AppLayout>

interface Props {
  auth: { user: LayoutProps['user'] }
  appSettings: (NonNullable<LayoutProps['appSettings']> & { contactEmail?: string | null }) | null
  menus: LayoutProps['menus']
}

export default function Contact({ auth, appSettings, menus }: Props) {
  const { data, setData, post, processing, errors, reset } = useForm({
    name: '',
    email: '',
    subject: '',
    message: '',
    website: '',
  })
  const contactEmail = appSettings?.contactEmail?.trim()

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    post('/contact', { preserveScroll: true, onSuccess: () => reset() })
  }

  return (
    <>
      <Head title="Contact" />

      <AppLayout user={auth.user} appSettings={appSettings} menus={menus} width="narrow">
        <div className="mb-6">
          <Link href="/">
            <Button variant="ghost" size="sm">
              <ChevronLeft className="mr-2 h-4 w-4" />
              Retour à l'accueil
            </Button>
          </Link>
        </div>

        <div className="space-y-6">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold mb-4">Contactez-nous</h1>
            <p className="text-xl text-muted-foreground">
              Nous sommes là pour répondre à vos questions
            </p>
          </div>

          {contactEmail && (
            <Card className="mb-8">
              <CardContent className="pt-6">
                <div className="flex flex-col items-center text-center space-y-2">
                  <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
                    <Mail className="h-6 w-6 text-primary" />
                  </div>
                  <h2 className="font-semibold">Email</h2>
                  <a
                    href={`mailto:${contactEmail}`}
                    className="text-sm text-muted-foreground hover:underline"
                  >
                    {contactEmail}
                  </a>
                </div>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Envoyez-nous un message</CardTitle>
              <CardDescription>
                Remplissez le formulaire ci-dessous et nous vous répondrons dans les plus brefs
                délais
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="name">Nom complet *</Label>
                    <Input
                      id="name"
                      value={data.name}
                      onChange={(e) => setData('name', e.target.value)}
                      placeholder="Jean Dupont"
                      minLength={2}
                      maxLength={255}
                      required
                    />
                    {errors.name && <p className="text-sm text-red-500">{errors.name}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email">Email *</Label>
                    <Input
                      id="email"
                      type="email"
                      value={data.email}
                      onChange={(e) => setData('email', e.target.value)}
                      placeholder="jean.dupont@example.com"
                      maxLength={255}
                      required
                    />
                    {errors.email && <p className="text-sm text-red-500">{errors.email}</p>}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="subject">Sujet *</Label>
                  <Input
                    id="subject"
                    value={data.subject}
                    onChange={(e) => setData('subject', e.target.value)}
                    placeholder="À propos de..."
                    minLength={3}
                    maxLength={200}
                    required
                  />
                  {errors.subject && <p className="text-sm text-red-500">{errors.subject}</p>}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="message">Message *</Label>
                  <Textarea
                    id="message"
                    value={data.message}
                    onChange={(e) => setData('message', e.target.value)}
                    placeholder="Écrivez votre message ici..."
                    rows={6}
                    minLength={10}
                    maxLength={5000}
                    required
                  />
                  {errors.message && <p className="text-sm text-red-500">{errors.message}</p>}
                </div>

                {/* Anti-spam honeypot: off-screen, only bots fill it */}
                <div className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
                  <Label htmlFor="website">Site web (laisser vide)</Label>
                  <Input
                    id="website"
                    name="website"
                    tabIndex={-1}
                    autoComplete="off"
                    value={data.website}
                    onChange={(e) => setData('website', e.target.value)}
                  />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" disabled={processing} size="lg">
                    <Send className="mr-2 h-4 w-4" />
                    {processing ? 'Envoi en cours...' : 'Envoyer le message'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      </AppLayout>
    </>
  )
}
