import { MetadataRoute } from 'next'
import type { Octokit } from '@octokit/rest'
import { createOctokit } from '@/lib/octokit'
import { parseFrontmatter } from '@/lib/githubApi'

const BASE_URL = 'https://tinymind.me'
const PUBLIC_REPO = 'tinymind-blog'

/** Search returns at most 1000 results, so stop there rather than loop forever. */
const MAX_PAGES = 10
const PER_PAGE = 100

interface DiscoveredUser {
  login: string
  updatedAt: string
}

interface DiscoveredPost {
  id: string
  date: string
  /** Front matter `canonical:` pointing at another site: that copy is not ours to list. */
  canonicalElsewhere: boolean
}

interface DiscoveredProfile extends DiscoveredUser {
  /** False when GitHub could not be read for this user: list everything, as before. */
  known: boolean
  posts: DiscoveredPost[]
  hasThoughts: boolean
  hasAbout: boolean
}

interface ProfileQueryResult {
  blog: { entries?: Array<{ name: string; type: string; object: { text?: string } | null }> } | null
  thoughts: { byteSize?: number } | null
  about: { byteSize?: number } | null
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(new Error(`${label} timed out`)),
      timeoutMs
    )
    promise.then(
      (value) => {
        clearTimeout(timeout)
        resolve(value)
      },
      (error) => {
        clearTimeout(timeout)
        reject(error)
      }
    )
  })
}

/**
 * Find the users who have a TinyMind blog.
 *
 * There is no user table — GitHub is the database — so the only way to
 * enumerate authors is to ask GitHub which accounts have the repository. The
 * previous version hardcoded a single username, which meant every other user's
 * blog was absent from the sitemap entirely.
 */
async function discoverUsers(octokit: Octokit): Promise<DiscoveredUser[]> {
  const users = new Map<string, DiscoveredUser>()

  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data } = await octokit.search.repos({
      q: `${PUBLIC_REPO} in:name`,
      per_page: PER_PAGE,
      page,
    })

    for (const repo of data.items) {
      // `in:name` is a substring match, so require the exact repository name.
      if (repo.name !== PUBLIC_REPO || repo.private || !repo.owner?.login) {
        continue
      }
      const login = repo.owner.login
      if (!users.has(login)) {
        users.set(login, { login, updatedAt: repo.pushed_at || repo.updated_at })
      }
    }

    if (data.items.length < PER_PAGE) {
      break
    }
  }

  return Array.from(users.values())
}

/**
 * What each profile actually contains: its posts (with the date and any
 * canonical from their front matter), and whether thoughts and an about page
 * exist. One GraphQL request covers a batch of users.
 */
async function discoverProfiles(
  octokit: Octokit,
  users: DiscoveredUser[]
): Promise<DiscoveredProfile[]> {
  // Post bodies come back with the tree, so keep batches modest.
  const batchSize = 25
  const batches: DiscoveredUser[][] = []
  for (let offset = 0; offset < users.length; offset += batchSize) {
    batches.push(users.slice(offset, offset + batchSize))
  }

  const discovered = await Promise.all(batches.map(async (batch, batchIndex) => {
    const declarations = batch
      .flatMap((_, index) => [`$owner${index}: String!`, `$repo${index}: String!`])
      .join(', ')
    const repositories = batch
      .map(
        (_, index) => `
          repo${index}: repository(owner: $owner${index}, name: $repo${index}) {
            blog: object(expression: "HEAD:content/blog") {
              ... on Tree { entries { name type object { ... on Blob { text } } } }
            }
            thoughts: object(expression: "HEAD:content/thoughts.json") { ... on Blob { byteSize } }
            about: object(expression: "HEAD:content/about.md") { ... on Blob { byteSize } }
          }
        `
      )
      .join('\n')
    const variables = Object.fromEntries(
      batch.flatMap((user, index) => [
        [`owner${index}`, user.login],
        [`repo${index}`, PUBLIC_REPO],
      ])
    )

    let data: Record<string, ProfileQueryResult | null>
    try {
      data = await octokit.graphql<Record<string, ProfileQueryResult | null>>(
        `query(${declarations}) { ${repositories} }`,
        variables
      )
    } catch (error) {
      // A repository found by search can be gone by now (renamed or deleted
      // account). GraphQL then reports NOT_FOUND for that one alias but still
      // returns everyone else's data, so keep it.
      const partial = (error as { data?: Record<string, ProfileQueryResult | null> }).data
      if (!partial) {
        console.error(`Sitemap: profile discovery failed for batch ${batchIndex + 1}:`, error)
        return batch.map((user): DiscoveredProfile => ({ ...user, known: false, posts: [], hasThoughts: true, hasAbout: true }))
      }
      data = partial
    }

    return batch.map((user, index): DiscoveredProfile => {
      const repo = data[`repo${index}`]
      const posts: DiscoveredPost[] = []
      for (const entry of repo?.blog?.entries ?? []) {
        if (entry.type !== 'blob' || !entry.name.endsWith('.md') || entry.name === '.gitkeep') continue
        const id = entry.name.replace(/\.md$/, '')
        const { date, canonical } = parseFrontmatter(entry.object?.text ?? '', id, user.updatedAt)
        posts.push({ id, date, canonicalElsewhere: !!canonical && new URL(canonical).host !== new URL(BASE_URL).host })
      }
      return {
        ...user,
        known: true,
        posts,
        // "[]" is an empty thoughts.json.
        hasThoughts: (repo?.thoughts?.byteSize ?? 0) > 4,
        hasAbout: (repo?.about?.byteSize ?? 0) > 0,
      }
    })
  }))

  return discovered.flat()
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: new Date(),
      changeFrequency: 'daily',
      priority: 1,
    },
  ]

  let users: DiscoveredUser[] = []
  const token = process.env.GITHUB_TOKEN || process.env.GITHUB_ACCESS_TOKEN
  const octokit = createOctokit(token)
  try {
    users = await withTimeout(discoverUsers(octokit), 20_000, 'User discovery')
  } catch (error) {
    // A degraded sitemap beats a failed build or an empty response.
    console.error('Sitemap: user discovery failed, emitting static pages only:', error)
    return staticPages
  }

  let profiles: DiscoveredProfile[]
  try {
    profiles = await withTimeout(discoverProfiles(octokit, users), 25_000, 'Profile discovery')
  } catch (error) {
    console.error('Sitemap: profile discovery failed, listing every profile page:', error)
    profiles = users.map((user) => ({ ...user, known: false, posts: [], hasThoughts: true, hasAbout: true }))
  }

  // GitHub logins are case-insensitive and pages declare lowercase canonicals,
  // so list the same lowercase URLs.
  const userPages: MetadataRoute.Sitemap = []
  const postPages: MetadataRoute.Sitemap = []
  for (const profile of profiles) {
    const base = `${BASE_URL}/${profile.login.toLowerCase()}`
    const ownPosts = profile.posts.filter((post) => !post.canonicalElsewhere)
    const latest = ownPosts.reduce((max, post) => (post.date > max ? post.date : max), '')
    const lastModified = new Date(latest || profile.updatedAt)
    // Empty pages are noindex (see the profile pages), so they stay out of here too.
    if (!profile.known || profile.posts.length > 0) {
      userPages.push(
        { url: base, lastModified, changeFrequency: 'weekly', priority: 0.8 },
        { url: `${base}/blog`, lastModified, changeFrequency: 'weekly', priority: 0.7 }
      )
    }
    if (profile.hasThoughts) {
      userPages.push({ url: `${base}/thoughts`, lastModified: new Date(profile.updatedAt), changeFrequency: 'weekly', priority: 0.6 })
    }
    if (profile.hasAbout) {
      userPages.push({ url: `${base}/about`, lastModified: new Date(profile.updatedAt), changeFrequency: 'monthly', priority: 0.5 })
    }
    for (const post of ownPosts) {
      postPages.push({
        url: `${base}/blog/${encodeURIComponent(post.id)}`,
        lastModified: new Date(post.date),
        changeFrequency: 'monthly',
        priority: 0.6,
      })
    }
  }

  const sitemap = [...staticPages, ...userPages, ...postPages].slice(0, 50_000)
  console.log(`Sitemap: ${users.length} users, ${postPages.length} posts, ${sitemap.length} URLs`)
  return sitemap
}
