# The workspace Kelvin, its types, and the two members Nora and Mateo. seed.sh runs it inside Barkpark's own code,
# since making the first workspace over the net takes an admin key, and we never make one.
# Can be run again: what is there stays. No password is printed.

# The small boot Barkpark has for this: no web server and no job queue, so it can run beside the real one.
Barkpark.OneShot.boot!()

alias Barkpark.{Accounts, Content, Tenancy}

secret = System.fetch_env!("SECRET")
here = System.fetch_env!("HERE")
dataset = "production"

# A file for its owner alone before there is anything in it.
write = fn name, text ->
  path = Path.join(secret, name)
  File.touch!(path)
  File.chmod!(path, 0o600)
  File.write!(path, text)
end

# The thing itself, or a crash that says what was wrong.
made = fn {:ok, thing} -> thing end

workspace =
  Tenancy.get_workspace_by_slug("kelvin") ||
    made.(Tenancy.create_workspace(%{name: "Kelvin", slug: "kelvin"}))

project =
  Tenancy.get_project("kelvin", "default") ||
    made.(Tenancy.create_project_with_dataset(workspace, %{name: "Default", slug: "default"}))

scope = [workspace_id: workspace.id, project_id: project.id]

# Private: a type that says nothing is open to all. Live: a save is there for everyone at once, with no draft.
ours =
  for type <- Jason.decode!(File.read!(Path.join(here, "types.json"))),
      do: Map.merge(type, %{"visibility" => "private", "live_edit" => true})

# Barkpark puts its picture types in its Default workspace only, and an upload needs them in ours.
pictures =
  for name <- ["media_asset", "media_collection"],
      do: Jason.decode!(File.read!("priv/plugins/media/schemas/#{name}.json"))

for type <- ours ++ pictures, do: made.(Content.upsert_schema(type, dataset, scope))

# Ordinary members: they read, write and publish, and administer nothing.
people =
  for {short, name} <- [{"nora", "Nora Lind"}, {"mateo", "Mateo Cruz"}] do
    email = "#{short}@kelvin.example"
    file = Path.join(secret, "#{short}.password")
    known = Accounts.get_user_by_email(email)

    if known && not File.exists?(file) do
      raise "#{email} is there, but the file with the password is gone. Run down.sh --wipe and begin again."
    end

    unless File.exists?(file) do
      write.("#{short}.password", Base.url_encode64(:crypto.strong_rand_bytes(18)) <> "\n")
    end

    password = String.trim(File.read!(file))

    user = known || made.(Accounts.register_user(%{email: email, password: password}))

    # There is no post office here, so the address is confirmed on our word.
    :ok = elem(Accounts.confirm_user_by_operator(email), 0)
    made.(Accounts.update_display_name(user, %{display_name: name}))

    # "user" is said aloud: left out, Barkpark takes it for an API key, and the door stays shut.
    unless Tenancy.Auth.membership(user, workspace.id),
      do: made.(Tenancy.Auth.create_membership(workspace.id, user.id, "member", "user"))

    write.("#{short}.login.json", Jason.encode!(%{email: email, password: password}))
    {short, user.id}
  end

# Which account is which person, for the faces on the desk. seed.sh sends it in with the rest of the content.
write.("accounts.json", Jason.encode!(Map.new(people)))
IO.puts("Kelvin is there, with #{length(ours)} types of ours and the members Nora and Mateo.")
