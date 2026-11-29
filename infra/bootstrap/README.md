# Bootstrap

Applied once by hand with admin credentials. Creates the GitHub Actions IAM roles; reuses the account's existing GitHub OIDC provider and the `static-sites` Terraform state bucket.

| Resource | Purpose |
|---|---|
| `foxtrot-gha-plan` | assumed by pull requests (`repo:klawik-j/foxtrot:pull_request`); `ReadOnlyAccess` + state object |
| `foxtrot-gha-deploy` | assumed by pushes to `master`; manages only the `foxtrot` stack (incl. ACM certificate and Route 53 records), sends the SSM deploy command |
| `foxtrot-terraform-state` | read/write `foxtrot/terraform.tfstate` and its lock file |

```bash
terraform -chdir=infra/bootstrap init \
  -backend-config="bucket=static-sites-terraform-state-${ACCOUNT_ID}" \
  -backend-config="key=foxtrot/bootstrap.tfstate" \
  -backend-config="region=eu-central-1" \
  -backend-config="encrypt=true" \
  -backend-config="use_lockfile=true"
terraform -chdir=infra/bootstrap apply

# repository variables used by the workflows
terraform -chdir=infra/bootstrap output -json github_repository_variables \
  | jq -r 'to_entries[] | "\(.key) \(.value)"' \
  | while read -r k v; do gh variable set "$k" --body "$v"; done
```
