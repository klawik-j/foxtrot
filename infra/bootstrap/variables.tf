variable "aws_region" {
  type    = string
  default = "eu-central-1"
}

variable "project_name" {
  description = "Prefix of every resource the main stack manages; the deploy role is scoped to it."
  type        = string
  default     = "foxtrot"
}

variable "github_repository" {
  description = "Repository allowed to assume the roles, as owner/name."
  type        = string
  default     = "klawik-j/foxtrot"
}

variable "default_branch" {
  description = "Branch whose pushes may assume the deploy role."
  type        = string
  default     = "master"
}

variable "state_bucket" {
  description = "Existing Terraform state bucket (created by the static-sites bootstrap)."
  type        = string
  default     = "static-sites-terraform-state-986545846930"
}

variable "state_key" {
  description = "State object of the main stack."
  type        = string
  default     = "foxtrot/terraform.tfstate"
}
