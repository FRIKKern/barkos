# Adds the types in types.json that Kelvin doesn't have. types.sh runs it inside Barkpark's own code, since a new type
# over the net takes an admin key, and we never make one. It writes nothing but types.

# The small boot Barkpark has for this: no web server and no job queue, so it can run beside the real one.
Barkpark.OneShot.boot!()

alias Barkpark.{Content, Tenancy}

dataset = "production"

project =
  Tenancy.get_project("kelvin", "default") || raise "There is no Kelvin here. Run seed.sh first."

workspace_id = project.workspace_id
scope = [workspace_id: workspace_id, project_id: project.id]

# Another workspace's type of the same name is not ours.
there? = fn name ->
  match?({:ok, %{workspace_id: ^workspace_id}}, Content.get_schema(name, dataset, scope))
end

types = Jason.decode!(File.read!(Path.join(System.fetch_env!("HERE"), "types.json")))
{old, new} = Enum.split_with(types, fn type -> there?.(type["name"]) end)

# Private and live, as in place.exs: for members only, and a save is there for everyone at once.
for type <- new do
  {:ok, _} =
    Content.upsert_schema(Map.merge(type, %{"visibility" => "private", "live_edit" => true}), dataset, scope)
end

names = fn list -> if list == [], do: "none", else: Enum.map_join(list, ", ", & &1["name"]) end
IO.puts("There from before, and left alone: #{names.(old)}")
IO.puts("New: #{names.(new)}")
