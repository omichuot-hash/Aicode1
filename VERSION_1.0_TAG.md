# Git Tagging Instructions — FilmAI Studio Enterprise v1.0.0

Follow these steps to tag and freeze the release candidate codebase in your Git repository.

---

## 1. Commit and Sync Codebase
Ensure all audited files are committed and pushed to the upstream branch:
```bash
git add .
git commit -m "chore: finalize v1.0.0 release configurations and manuals"
git push origin master
```

---

## 2. Generate and Push Release Tag
Tag the repository as `v1.0.0` to lock the codebase:
```bash
# Tag current commit with version indicator
git tag -a v1.0.0 -m "Release v1.0.0 - Production Enterprise Edition"

# Push tag to upstream origin
git push origin v1.0.0
```

---

## 3. Deployment Build Freeze
Following Git tag creation, the GitHub CI/CD runner compiles the release packages (`filmai-studio-orchestrator:v1.0.0` and `filmai-studio-frontend:v1.0.0`) and pushes them to AWS ECR/Docker Hub automatically.
```bash
# Verify tag build status in GitHub Actions dashboard
gh run list --branch v1.0.0
```
```
tag v1.0.0: Certified Release Candidate 🚀
```
