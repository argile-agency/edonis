import { Search } from 'lucide-react'
import { Checkbox } from '~/components/ui/checkbox'
import { Input } from '~/components/ui/input'
import { Label } from '~/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '~/components/ui/select'
import { Switch } from '~/components/ui/switch'
import { Textarea } from '~/components/ui/textarea'
import { ShowcaseSection } from './section-header'

// Fields are uncontrolled and sit in no form: nothing is submitted. Input extras shown per D-14; the error state is back since 3.2 (D-02).
export function FormsSection() {
  return (
    <ShowcaseSection
      id="formulaires"
      title="Formulaires"
      intro="Chaque champ a une étiquette visible, reliée au champ pour les lecteurs d'écran."
      components="Input (leftElement, rightElement, success, error, helperText, inputSize), Label, Select, Textarea, Checkbox, Switch"
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="vitrine-nom-du-cours">Nom du cours</Label>
          <Input id="vitrine-nom-du-cours" placeholder="Introduction à JavaScript" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="vitrine-categorie">Catégorie</Label>
          <Select defaultValue="informatique">
            <SelectTrigger id="vitrine-categorie">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="informatique">Informatique</SelectItem>
              <SelectItem value="langues">Langues</SelectItem>
              <SelectItem value="sciences">Sciences</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="vitrine-description">Description</Label>
          <Textarea id="vitrine-description" />
        </div>
        <div className="flex items-center gap-2">
          <Checkbox id="vitrine-publier" />
          <Label htmlFor="vitrine-publier">Publier immédiatement</Label>
        </div>
        <div className="flex items-center gap-2">
          <Switch id="vitrine-inscriptions" />
          <Label htmlFor="vitrine-inscriptions">Inscriptions ouvertes</Label>
        </div>
        <div className="space-y-2">
          <Label htmlFor="vitrine-code-inscription">Code d'inscription</Label>
          <Input id="vitrine-code-inscription" disabled defaultValue="JS-2026" />
        </div>
      </div>
      <h3 className="mt-8 mb-4 text-base font-bold">Options du champ</h3>
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="vitrine-recherche">Rechercher un cours</Label>
          <Input
            id="vitrine-recherche"
            type="search"
            placeholder="Titre ou enseignant"
            leftElement={<Search className="h-4 w-4" aria-hidden="true" />}
          />
          <p className="text-sm font-mono text-muted-foreground">leftElement</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="vitrine-duree">Durée estimée</Label>
          <Input id="vitrine-duree" defaultValue="45" rightElement="min" />
          <p className="text-sm font-mono text-muted-foreground">rightElement</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="vitrine-identifiant">Identifiant du cours</Label>
          <Input
            id="vitrine-identifiant"
            defaultValue="intro-javascript"
            success
            helperText="Cet identifiant est disponible."
          />
          <p className="text-sm font-mono text-muted-foreground">success</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="vitrine-email">Adresse email</Label>
          <Input
            id="vitrine-email"
            type="email"
            defaultValue="marie@exemple"
            error="Saisissez une adresse email valide."
          />
          <p className="text-sm font-mono text-muted-foreground">error</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="vitrine-places">Nombre de places</Label>
          <Input
            id="vitrine-places"
            type="number"
            defaultValue="30"
            helperText="Laissez vide pour un nombre illimité."
          />
          <p className="text-sm font-mono text-muted-foreground">helperText</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="vitrine-taille-petite">Mot-clé</Label>
          <Input id="vitrine-taille-petite" inputSize="sm" defaultValue="boucles" />
          <p className="text-sm font-mono text-muted-foreground">inputSize="sm"</p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="vitrine-taille-grande">Titre de la leçon</Label>
          <Input
            id="vitrine-taille-grande"
            inputSize="lg"
            defaultValue="Les boucles en JavaScript"
          />
          <p className="text-sm font-mono text-muted-foreground">inputSize="lg"</p>
        </div>
      </div>
    </ShowcaseSection>
  )
}
