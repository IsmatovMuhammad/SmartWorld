# SmartWorld Web API
# Build context: the backend/ folder
#   docker build -t smartworld-api ./backend
#   docker run -p 8080:8080 -e ConnectionStrings__DefaultConnection="Host=...;..." smartworld-api

# ---------- restore ----------
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS restore
WORKDIR /source

# Copy only the solution and project files first, so this layer (and the NuGet restore)
# stays cached until one of them changes.
COPY ["SmartWorld.sln", "./"]
COPY ["src/SmartWorld.Domain/SmartWorld.Domain.csproj", "src/SmartWorld.Domain/"]
COPY ["src/SmartWorld.Application/SmartWorld.Application.csproj", "src/SmartWorld.Application/"]
COPY ["src/SmartWorld.Infrastructure/SmartWorld.Infrastructure.csproj", "src/SmartWorld.Infrastructure/"]
COPY ["src/SmartWorld.WebAPI/SmartWorld.WebAPI.csproj", "src/SmartWorld.WebAPI/"]
RUN dotnet restore "SmartWorld.sln"

# ---------- build ----------
FROM restore AS build
COPY . .
RUN dotnet build "SmartWorld.sln" -c Release --no-restore

# ---------- publish ----------
FROM build AS publish
RUN dotnet publish "src/SmartWorld.WebAPI/SmartWorld.WebAPI.csproj" -c Release --no-build -o /app/publish /p:UseAppHost=false

# ---------- runtime ----------
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS final
WORKDIR /app
COPY --from=publish /app/publish .

# Port 8080 is unprivileged, so the app can run as the image's built-in non-root user.
ENV ASPNETCORE_URLS=http://+:8080
EXPOSE 8080
USER $APP_UID

ENTRYPOINT ["dotnet", "SmartWorld.WebAPI.dll"]
