# ---- Build stage ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restore first, so package downloads are cached while only code changes.
COPY SmartWorld.sln ./
COPY src/SmartWorld.Domain/SmartWorld.Domain.csproj src/SmartWorld.Domain/
COPY src/SmartWorld.Application/SmartWorld.Application.csproj src/SmartWorld.Application/
COPY src/SmartWorld.Infrastructure/SmartWorld.Infrastructure.csproj src/SmartWorld.Infrastructure/
COPY src/SmartWorld.WebAPI/SmartWorld.WebAPI.csproj src/SmartWorld.WebAPI/
RUN dotnet restore src/SmartWorld.WebAPI/SmartWorld.WebAPI.csproj

COPY . .
RUN dotnet publish src/SmartWorld.WebAPI/SmartWorld.WebAPI.csproj -c Release -o /app/publish --no-restore

# ---- Runtime stage ----
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .

# Uploaded lesson files and course pictures live here (a Docker volume in docker-compose.yml).
RUN mkdir -p /app/App_Data/uploads && chown -R $APP_UID /app/App_Data
USER $APP_UID

ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "SmartWorld.WebAPI.dll"]
