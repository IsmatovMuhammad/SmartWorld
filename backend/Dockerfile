FROM mcr.microsoft.com/dotnet/sdk:9.0 AS build
WORKDIR /src

COPY ["SmartWorld.WebAPI/SmartWorld.WebAPI.csproj", "SmartWorld.WebAPI/"]
COPY ["SmartWorld.Infrastructure/SmartWorld.Infrastructure.csproj", "SmartWorld.Infrastructure/"]
RUN dotnet restore "SmartWorld.WebAPI/SmartWorld.WebAPI.csproj"

COPY . .
WORKDIR "/src/SmartWorld.WebAPI"
RUN dotnet publish "SmartWorld.WebAPI.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:9.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
EXPOSE 8080
ENV ASPNETCORE_URLS=http://+:8080
ENTRYPOINT ["dotnet", "SmartWorld.WebAPI.dll"]