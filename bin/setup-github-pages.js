import { $ } from "bun";
import pkg from "../package.json" assert { type: "json" };

async function ask(question) {
    process.stdout.write(question);
    for await (const line of console) {
        return line.trim();
    }
}

const GITHUB_API_URL = "https://api.github.com";

console.log("--- GitHub Project Setup for Reveal.js Template ---");

// 1. Resolve Token (from .env or user input)
let token = process.env.GITHUB_TOKEN;
if (!token) {
    token = await ask("Enter your GitHub Personal Access Token (with 'repo' scope): ");
} else {
    console.log("Using GitHub token from environment.");
}

if (!token) {
    console.error("Error: Token is required.");
    process.exit(1);
}

// 2. Resolve Repository Information (from package.json, git remote, or user input)
let repoOwner = pkg.github_repo_owner;
let repoName = pkg.github_repo_name;

if (!repoOwner || !repoName) {
    console.log("Attempting to infer repository from git remote...");
    try {
        const gitRemote = await $`git remote get-url origin`.text();
        const match = gitRemote.match(/github\.com[\/:](?<owner>[^\/]+)\/(?<repo>[^\/\.]+)(?:\.git)?$/i);
        if (match && match.groups) {
            repoOwner = match.groups.owner;
            repoName = match.groups.repo;
            console.log(`Inferred repository: ${repoOwner}/${repoName}`);
        }
    } catch (e) {
        console.log("Could not infer from git remote.");
    }
}

if (!repoOwner) {
    repoOwner = await ask("Enter the GitHub repository owner (username or organization): ");
}

if (!repoName) {
    repoName = await ask("Enter the GitHub repository name: ");
}

if (!repoOwner || !repoName) {
    console.error("Error: Repository owner and name are required.");
    process.exit(1);
}

// Fetch current settings
console.log(`Fetching current settings for repository ${repoOwner}/${repoName}...`);
try {
    const response = await fetch(`${GITHUB_API_URL}/repos/${repoOwner}/${repoName}`, {
        headers: {
            "Authorization": `token ${token}`,
            "Accept": "application/vnd.github.v3+json"
        }
    });
    
    const data = await response.json();
    if (data.message && data.message.includes("Bad credentials")) {
        console.error("Error: Invalid GitHub token. Please ensure it has 'repo' scope.");
        process.exit(1);
    } else if (data.message) {
        console.error(`Error from GitHub API: ${data.message}`);
        process.exit(1);
    }
    console.log(`Repository: ${data.full_name}`);
} catch (e) {
    console.error(`Failed to connect to GitHub API: ${e.message}`);
    process.exit(1);
}

// Custom Domain
const addDomain = await ask("Do you want to add a custom domain to GitHub Pages? (y/N): ");

if (addDomain.toLowerCase() === 'y') {
    let domainName = pkg.domain;
    if (!domainName) {
      domainName = await ask("Enter the custom domain name (e.g., my-presentation.com): ");
    }
    if (domainName) {
        console.log(`Setting custom domain: ${domainName}...`);
        try {
            const domainResponse = await fetch(`${GITHUB_API_URL}/repos/${repoOwner}/${repoName}/pages`, {
                method: "PUT",
                headers: {
                    "Authorization": `token ${token}`,
                    "Accept": "application/vnd.github.v3+json"
                },
                body: JSON.stringify({
                    cname: domainName,
                    source: "gh-pages" // Assuming the gh-pages branch
                })
            });

            if (domainResponse.ok) {
                console.log(`✅ Success: Custom domain ${domainName} set.`);
            } else {
                const errorData = await domainResponse.json();
                console.error("❌ Failed to set custom domain.");
                console.debug(errorData);
            }
        } catch (e) {
            console.error(`Error setting custom domain: ${e.message}`);
        }
    }
}

console.log("\nConfiguration complete.");