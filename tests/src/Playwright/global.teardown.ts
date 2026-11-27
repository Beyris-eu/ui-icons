import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { getRootDir } from './utilities/DrupalFilesystem'

// Each test-site.php install appends a sites.php entry its tear-down never
// removes, so the file grows on every run. Tests reach their site through the
// SIMPLETEST_USER_AGENT cookie, not sites.php: drop the entries of the test
// sites that are gone. It runs once all workers have stopped, so no install
// appends to the file meanwhile.
export default function globalTeardown(): void {
  const sitesDir = `${getRootDir()}/sites`
  const file = `${sitesDir}/sites.php`
  if (!existsSync(file)) {
    return
  }
  const content = readFileSync(file, 'utf8')
  const pruned = content.replace(/\$sites\['[^']*'\] = '(simpletest\/\d+)';/g, (entry, path) =>
    existsSync(`${sitesDir}/${path}`) ? entry : '',
  )
  if (pruned !== content) {
    writeFileSync(file, pruned)
  }
}
