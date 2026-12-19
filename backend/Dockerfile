# Build context: the backend/ folder
#   docker build -t smartworld-api ./backend
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /source

# Restore layer: copy every project file first so `dotnet restore` is cached until a .csproj changes.
COPY ["src/SmartWorld.Domain/SmartWorld.Domain.csproj", "src/SmartWorld.Domain/"]
COPY ["src/SmartWorld.Application/SmartWorld.Application.csproj", "src/SmartWorld.Application/"]
COPY ["src/SmartWorld.Infrastructure/SmartWorld.Infrastructure.csproj", "src/SmartWorld.Infrastructure/"]
COPY ["src/SmartWorld.WebAPI/SmartWorld.WebAPI.csproj", "src/SmartWorld.WebAPI/"]
RUN dotnet restore "src/SmartWorld.WebAPI/SmartWorld.WebAPI.csproj"

COPY . .
WORKDIR "/source/src/SmartWorld.WebAPI"
RUN dotnet publish "SmartWorld.WebAPI.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080
ENTRYPOINT ["dotnet", "SmartWorld.WebAPI.dll"]
