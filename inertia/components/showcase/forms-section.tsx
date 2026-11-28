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

// Fields are uncontrolled and sit in no form: nothing is submitted.
export function FormsSection() {
  return (
    <ShowcaseSection
      id="formulaires"
      title="Formulaires"
      intro="Chaque champ a une étiquette visible, reliée au champ pour les lecteurs d'écran."
      components="Input, Label, Select, Textarea, Checkbox, Switch"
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
    </ShowcaseSection>
  )
}
