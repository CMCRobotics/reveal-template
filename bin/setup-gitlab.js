import { $ } from "bun";
import pkg from "../package.json" assert { type: "json" };

async function ask(question) {
    process.stdout.write(question);
    for await (const line of console) {
        return line.trim();
    }
}

const GITLAB_URL = "https://gitlab.cern.ch";

console.log("--- GitLab Project Setup for Reveal.js Template ---");

// 1. Resolve Token (from .env or user input)
let token = process.env.GITLAB_TOKEN;
if (!token) {
    token = await ask("Enter your GitLab Personal Access Token (with 'api' scope): ");
} else {
    console.log("Using GitLab token from environment.");
}

if (!token) {
    console.error("Error: Token is required.");
    process.exit(1);
}

// 2. Resolve Project ID (from package.json or user input)
let projectId = pkg.gitlab_project_id;
if (!projectId) {
    projectId = await ask("Enter your Project ID (or URL-encoded path, e.g., 'group%2Fproject'): ");
} else {
    console.log(`Using Project ID from package.json: ${projectId}`);
}

if (!projectId) {
    console.error("Error: Project ID is required.");
    process.exit(1);
}

// Fetch current settings
console.log(`Fetching current settings for project ${projectId}...`);
try {
    const response = await fetch(`${GITLAB_URL}/api/v4/projects/${projectId}`, {
        headers: { "PRIVATE-TOKEN": token }
    });
    
    const data = await response.json();
    if (data.message) {
        console.error(`Error from GitLab API: ${data.message}`);
        process.exit(1);
    }
    console.log(`Project: ${data.name_with_namespace}`);
} catch (e) {
    console.error(`Failed to connect to GitLab: ${e.message}`);
    process.exit(1);
}

// Update Pages settings
console.log("Updating GitLab Pages settings (enabling Unique Domain)...");
try {
    const updateResponse = await fetch(`${GITLAB_URL}/api/v4/projects/${projectId}`, {
        method: "PUT",
        headers: {
            "PRIVATE-TOKEN": token,
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            pages_unique_domain: true
        })
    });

    const updateData = await updateResponse.json();
    if (updateData.pages_unique_domain === true) {
        console.log("✅ Success: 'Use Unique Domain' is now enabled.");
    } else {
        console.error("❌ Failed to update 'Use Unique Domain'.");
        console.debug(updateData);
    }
} catch (e) {
    console.error(`Error updating settings: ${e.message}`);
}

// Custom Domain
const addDomain = await ask("Do you want to add a custom domain? (y/N): ");

if (addDomain.toLowerCase() === 'y') {
    let domainName = pkg.domain;
    if (!domainName) {
      domainName = await ask("Enter the custom domain name (e.g., my-presentation.web.cern.ch): ");
    }
    if (domainName) {
        console.log(`Adding custom domain: ${domainName}...`);
        try {
            const domainResponse = await fetch(`${GITLAB_URL}/api/v4/projects/${projectId}/pages/domains`, {
                method: "POST",
                headers: { "PRIVATE-TOKEN": token },
                body: new URLSearchParams({
                    domain: domainName,
                    auto_ssl_enabled: "true"
                })
            });

            const domainData = await domainResponse.json();
            if (domainData.domain) {
                console.log(`✅ Success: Domain ${domainName} added.`);
                console.log("Note: Primary domain enforcement is OFF by default for new domains.");
            } else {
                console.error("❌ Failed to add domain.");
                console.debug(domainData);
            }
        } catch (e) {
            console.error(`Error adding domain: ${e.message}`);
        }
    }
}

console.log("\nConfiguration complete.");
