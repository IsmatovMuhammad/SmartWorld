# ---- Build stage ----
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Restore first, so package downloads are cached while only code changes.
COPY Learning.sln ./
COPY src/Learning.Domain/Learning.Domain.csproj src/Learning.Domain/
COPY src/Learning.Application/Learning.Application.csproj src/Learning.Application/
COPY src/Learning.Infrastructure/Learning.Infrastructure.csproj src/Learning.Infrastructure/
COPY src/Learning.WebAPI/Learning.WebAPI.csproj src/Learning.WebAPI/
RUN dotnet restore src/Learning.WebAPI/Learning.WebAPI.csproj

COPY . .
RUN dotnet publish src/Learning.WebAPI/Learning.WebAPI.csproj -c Release -o /app/publish --no-restore

# ---- Runtime stage ----
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .

# Uploaded lesson files and course pictures live here (a Docker volume in docker-compose.yml).
RUN mkdir -p /app/App_Data/uploads && chown -R $APP_UID /app/App_Data
USER $APP_UID

ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "Learning.WebAPI.dll"]
